import { gitHubEmojis } from '@tiptap/extension-emoji'

export function useEditorEmojis() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items: any[] = gitHubEmojis.filter(
    emoji => !emoji.name.startsWith('regional_indicator_')
  )

  return {
    items
  }
}
