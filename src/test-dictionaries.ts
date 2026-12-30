const lists = import.meta.glob<string[]>('/node_modules/wordlist-english/{english,british,american}-words-*.json', {
  eager: true,
  import: 'default',
})
const list = (name: string) =>
  Object.entries(lists)
    .filter(([path]) => path.includes(`/${name}-words-`))
    .flatMap(([, words]) => words)

const everywhere = list('english')
/** For tests only: the words that are spelled right in each kind of English. */
export const dictionaries: Record<string, Set<string>> = {
  'en-GB': new Set([...everywhere, ...list('british')]),
  'en-US': new Set([...everywhere, ...list('american')]),
}
