type CardLike = {
  style?: Record<string, string>
  classList?: { contains(value: string): boolean }
  querySelector(selector: string): any
}

type PlayerLike = {
  offsetHeight?: number
}

type ApplyPanelHeightOptions = {
  getComputedStyleImpl?: (node: any) => { paddingBottom?: string }
  limitedHeightPx?: number
}

const DEFAULT_LIMITED_HEIGHT_PX = 320

function resolveTargetHeight(player: PlayerLike, card: CardLike, options: ApplyPanelHeightOptions): number | null {
  if (card.classList?.contains('glarity--minimized')) return null

  const playerHeight = Number(player.offsetHeight) || 0
  if (!playerHeight) return null

  if (card.classList?.contains('glarity--height-limited')) {
    const limited = Number(options.limitedHeightPx) || DEFAULT_LIMITED_HEIGHT_PX
    return Math.min(limited, playerHeight)
  }

  return playerHeight
}

export function clearPanelHeight(card: CardLike | null | undefined): void {
  if (!card) return

  if (card.style) {
    card.style.height = ''
    card.style.maxHeight = ''
  }

  const stretchBox = card.querySelector('#GlarityStretchableBox')
  const innerCard = card.querySelector('.glarity---card')
  const container = card.querySelector('.glarity--container')

  if (stretchBox?.style) stretchBox.style.height = ''
  if (innerCard?.style) innerCard.style.height = ''
  if (container?.style) {
    container.style.height = ''
    container.style.maxHeight = ''
    container.style.overflowY = ''
  }
}

export function applyPanelHeight(
  player: PlayerLike | null | undefined,
  card: CardLike | null | undefined,
  options: ApplyPanelHeightOptions = {},
): void {
  if (!player || !card) return

  if (card.classList?.contains('glarity--minimized')) {
    clearPanelHeight(card)
    return
  }

  const stretchBox = card.querySelector('#GlarityStretchableBox')
  const innerCard = card.querySelector('.glarity---card')
  const container = card.querySelector('.glarity--container')
  if (!stretchBox || !innerCard || !container) return

  const targetHeight = resolveTargetHeight(player, card, options)
  if (!targetHeight) return

  if (card.style) {
    card.style.height = `${targetHeight}px`
    card.style.maxHeight = `${targetHeight}px`
  }
  if (stretchBox.style) stretchBox.style.height = `${targetHeight}px`
  if (innerCard.style) innerCard.style.height = `${targetHeight}px`

  const getComputedStyleImpl = options.getComputedStyleImpl || ((node: any) => getComputedStyle(node))
  const paddingBottom = parseInt(getComputedStyleImpl(innerCard).paddingBottom || '0', 10) || 0
  const innerCardRect = innerCard.getBoundingClientRect ? innerCard.getBoundingClientRect() : null
  const containerRect = container.getBoundingClientRect ? container.getBoundingClientRect() : null
  const topOffset = innerCardRect && containerRect ? (containerRect.top - innerCardRect.top) : 55
  const contentHeight = (Number(innerCard.offsetHeight) || targetHeight) - topOffset - paddingBottom

  if (container.style) {
    container.style.height = `${contentHeight}px`
    container.style.maxHeight = `${contentHeight}px`
    container.style.overflowY = 'auto'
  }
}
