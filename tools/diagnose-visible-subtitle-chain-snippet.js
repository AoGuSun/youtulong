(async () => {
  const videoId = new URL(location.href).searchParams.get('v') || '';
  const terminalRe = /[。！？!?][」』）)\]】"'”’]*$/;
  const startPunctuationRe = /^[。！？!?、，,]/;
  const internalDanglingRe = /[。！？!?].+[^。！？!?」』）)\]】"'”’]$/;

  const normalize = (text) => String(text || '').replace(/\s+/g, '').trim();
  const lengthOf = (text) => normalize(text).length;
  const percentile = (values, p) => {
    if (!values.length) return 0;
    const sorted = values.slice().sort((left, right) => left - right);
    const index = Math.max(0, Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1));
    return sorted[index];
  };
  const summarizeRows = (rows) => {
    const normalized = (rows || []).filter((row) => row && row.text).map((row, index) => ({
      index,
      time: row.time || '',
      start: row.start,
      end: row.end,
      cueStartIndex: row.cueStartIndex,
      cueEndIndex: row.cueEndIndex,
      boundaryReason: row.boundaryReason || '',
      reasons: (row.boundaryInfo && row.boundaryInfo.reasons) || [],
      text: String(row.text || '').trim(),
      length: lengthOf(row.text),
    }));
    const lengths = normalized.map((row) => row.length);
    const reasonCounts = {};
    normalized.forEach((row) => {
      row.reasons.forEach((reason) => {
        reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
      });
    });
    return {
      count: normalized.length,
      avg: Number((lengths.reduce((sum, value) => sum + value, 0) / Math.max(1, lengths.length)).toFixed(1)),
      p50: percentile(lengths, 50),
      p90: percentile(lengths, 90),
      p95: percentile(lengths, 95),
      max: Math.max(0, ...lengths),
      terminalRate: Number((((normalized.length - normalized.filter((row) => !terminalRe.test(normalize(row.text))).length) / Math.max(1, normalized.length)) * 100).toFixed(1)),
      nonTerminal: normalized.filter((row) => !terminalRe.test(normalize(row.text))).length,
      shortRows: normalized.filter((row) => row.length <= 8).length,
      gt95: normalized.filter((row) => row.length > 95).length,
      gt120: normalized.filter((row) => row.length > 120).length,
      startPunctuation: normalized.filter((row) => startPunctuationRe.test(normalize(row.text))).length,
      internalDangling: normalized.filter((row) => internalDanglingRe.test(normalize(row.text))).length,
      comfortReasonRows: normalized.filter((row) => row.reasons.includes('readability.japanese_visible_comfort_rebalance')).length,
      boundaryRepairRows: normalized.filter((row) => row.reasons.includes('readability.japanese_visible_boundary_repair')).length,
      reasonCounts,
      longExamples: normalized
        .filter((row) => row.length > 95)
        .slice(0, 12)
        .map((row) => ({
          index: row.index,
          time: row.time,
          length: row.length,
          cueStartIndex: row.cueStartIndex,
          cueEndIndex: row.cueEndIndex,
          cueSpan: Number.isFinite(row.cueStartIndex) && Number.isFinite(row.cueEndIndex)
            ? row.cueEndIndex - row.cueStartIndex + 1
            : null,
          reasons: row.reasons,
          text: row.text.slice(0, 180),
        })),
      startPunctuationExamples: normalized
        .filter((row) => startPunctuationRe.test(normalize(row.text)))
        .slice(0, 8)
        .map((row) => ({
          index: row.index,
          time: row.time,
          length: row.length,
          cueStartIndex: row.cueStartIndex,
          cueEndIndex: row.cueEndIndex,
          reasons: row.reasons,
          text: row.text.slice(0, 180),
        })),
    };
  };
  const readJson = (key, fallback = null) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  };
  const getBuckets = () => {
    const index = readJson('__glaritySubtitleBucket__:__index__', []);
    const indexedKeys = Array.isArray(index)
      ? index.filter((item) => item && item.videoId === videoId).map((item) => item.key)
      : [];
    const storageKeys = Object.keys(localStorage).filter((key) => key.startsWith(`__glaritySubtitleBucket__:${videoId}:`));
    const keys = [...new Set([...indexedKeys, ...storageKeys])];
    return keys
      .map((key) => ({ key, entry: readJson(key, null) }))
      .filter((item) => item.entry)
      .sort((left, right) => Number(right.entry.timestamp || 0) - Number(left.entry.timestamp || 0));
  };
  const getDomRows = () => {
    const tab = document.querySelector('.glarity--tabs-gpt--transcript') || document;
    return [...tab.querySelectorAll('.glarity--transcript')]
      .map((row, index) => {
        const timeNode = row.querySelector('.transcript--time');
        const textNode = row.querySelector('.transcript--text');
        return {
          index,
          time: (timeNode && timeNode.textContent || '').replace(/\s+/g, ' ').trim(),
          text: (textNode && textNode.textContent || '').replace(/\s+/g, ' ').trim(),
        };
      })
      .filter((row) => row.text);
  };
  const importRuntime = async () => {
    if (!(chrome && chrome.runtime && chrome.runtime.getURL)) return null;
    try {
      const module = await import(chrome.runtime.getURL('src/subtitle/runtime.js') + '?visibleChainDiag=' + Date.now());
      return module && module.default ? module.default : module;
    } catch (error) {
      return { __error: String(error && error.stack || error) };
    }
  };

  const sourceRuntime = await importRuntime();
  const legacyService = globalThis.GlaritySubtitleContentService || null;
  const pageRuntime = globalThis.GlaritySubtitlePageRuntime || null;
  const buckets = getBuckets();
  const latestBucket = buckets[0] || null;
  const sourceEvents = sourceRuntime && typeof sourceRuntime.readDisplaySubtitleCache === 'function'
    ? sourceRuntime.readDisplaySubtitleCache(videoId, { storage: localStorage, nowMs: Date.now() })
    : null;
  const fallbackEvents = latestBucket && latestBucket.entry
    ? (Array.isArray(latestBucket.entry.rawEvents) && latestBucket.entry.rawEvents.length
      ? latestBucket.entry.rawEvents
      : latestBucket.entry.events)
    : [];
  const legacyNormalizedEvents = !sourceEvents && legacyService && typeof legacyService.normalizeCachedSubtitleEvents === 'function'
    ? legacyService.normalizeCachedSubtitleEvents(fallbackEvents)
    : null;
  const displayInput = sourceEvents || legacyNormalizedEvents || [];
  const sourceRebuilt = sourceRuntime && typeof sourceRuntime.buildDisplayTranscriptEntries === 'function'
    ? sourceRuntime.buildDisplayTranscriptEntries(displayInput, { language: 'ja' })
    : [];
  const sourceRebuiltVideoIdArg = sourceRuntime && typeof sourceRuntime.buildDisplayTranscriptEntries === 'function'
    ? sourceRuntime.buildDisplayTranscriptEntries(displayInput, videoId)
    : [];
  const legacyRebuilt = legacyService && typeof legacyService.buildDisplayTranscriptEntries === 'function'
    ? legacyService.buildDisplayTranscriptEntries(displayInput, videoId)
    : [];
  const domRows = getDomRows();
  const compareDomToSource = (() => {
    const source = sourceRebuiltVideoIdArg.length ? sourceRebuiltVideoIdArg : sourceRebuilt;
    const mismatches = [];
    const count = Math.min(domRows.length, source.length);
    for (let index = 0; index < count; index += 1) {
      if (normalize(domRows[index].text) !== normalize(source[index].text)) {
        mismatches.push({
          index,
          dom: { time: domRows[index].time, text: domRows[index].text.slice(0, 160) },
          source: { time: source[index].time, text: String(source[index].text || '').slice(0, 160), reasons: (source[index].boundaryInfo && source[index].boundaryInfo.reasons) || [] },
        });
        if (mismatches.length >= 8) break;
      }
    }
    return {
      domCount: domRows.length,
      rebuiltCount: source.length,
      sameCount: domRows.length === source.length && mismatches.length === 0,
      mismatchCount: mismatches.length,
      firstMismatches: mismatches,
    };
  })();
  const report = {
    context: {
      href: location.href,
      videoId,
      extensionId: chrome && chrome.runtime && chrome.runtime.id,
      hasSourceRuntime: !!(sourceRuntime && !sourceRuntime.__error),
      sourceRuntimeError: sourceRuntime && sourceRuntime.__error || '',
      hasLegacyService: !!legacyService,
      hasPageRuntime: !!pageRuntime,
      hasSubPanelDom: !!document.querySelector('.glarity--tabs-gpt--transcript'),
    },
    cache: {
      bucketCount: buckets.length,
      buckets: buckets.map((item) => ({
        key: item.key,
        sourcePath: item.entry.sourcePath,
        ageMin: Number(((Date.now() - Number(item.entry.timestamp || 0)) / 60000).toFixed(1)),
        events: Array.isArray(item.entry.events) ? item.entry.events.length : 0,
        rawEvents: Array.isArray(item.entry.rawEvents) ? item.entry.rawEvents.length : 0,
        bodyFormatUsed: item.entry.meta && item.entry.meta.bodyFormatUsed,
      })),
      displayInputCount: displayInput.length,
      displayInputMaxLength: Math.max(0, ...displayInput.map((item) => lengthOf(item.text))),
    },
    rebuilt: {
      sourceWithLanguageJa: summarizeRows(sourceRebuilt),
      sourceWithVideoIdArg: summarizeRows(sourceRebuiltVideoIdArg),
      legacyWithVideoIdArg: summarizeRows(legacyRebuilt),
    },
    dom: summarizeRows(domRows),
    alignment: compareDomToSource,
  };

  console.log('__GLARITY_VISIBLE_SUBTITLE_CHAIN_DIAG__');
  console.log(report);
  console.log(JSON.stringify(report, null, 2));
  return report;
})();
