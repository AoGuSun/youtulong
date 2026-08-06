const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const source = fs.readFileSync(path.join(__dirname, '..', 'options.js'), 'utf8')

test('backup migrate page lives on a dedicated bottom nav tab with one-click export and import', () => {
  assert.match(source, /option_nav_backup_migrate/)
  assert.match(source, /_glarityBackupMigratePage/)
  assert.match(source, /},"backupMigrate"\)/)
  assert.match(source, /data-glarity-backup-migrate-tab/)
  assert.match(source, /children:"💾"/)
  assert.match(source, /function _glarityEnsureBackupMigrateNavLast\(/)
  assert.match(source, /window\._glarityEnsureBackupMigrateNavLast=_glarityEnsureBackupMigrateNavLast/)
  assert.match(source, /_gcR2GetOptionsNavMessage\("option_nav_subtitle","字幕翻译"\)/)
  assert.ok(
    source.indexOf('window._glarityEnsureBackupMigrateNavLast&&window._glarityEnsureBackupMigrateNavLast()', source.indexOf('_gcR2GetOptionsNavMessage("option_nav_subtitle","字幕翻译")')) > 0,
    'expected active R2 subtitle inject to re-pin backup migrate last',
  )
  assert.ok(
    source.includes('window._glarityEnsureBackupMigrateNavLast&&window._glarityEnsureBackupMigrateNavLast()}catch(e){}}var panel=document.getElementById("glarityWebTranslationPanel")')
      || source.includes('glarityWebTranslationPanel') && source.includes('window._glarityEnsureBackupMigrateNavLast'),
    'expected web translation inject path to call backup migrate re-pin',
  )
  assert.match(source, /function _glarityExportUserConfig\(/)
  assert.match(source, /_glarityExportUserConfig\(\)/)
  assert.match(source, /window\.GlarityOpenImportConfig&&window\.GlarityOpenImportConfig\(\)/)
  assert.match(source, /\\u4e00\\u952e\\u5bfc\\u51fa/)
  assert.match(source, /\\u4e00\\u952e\\u5bfc\\u5165/)
  assert.doesNotMatch(source, /📤 导出配置/)
  assert.match(source, /📥 导入配置/)
  assert.match(source, /h1x=new Set\(\["youtube","provider","subtitleDiagnostics","cacheManagement","backupMigrate","youtube-qa"\]\)/)
})
