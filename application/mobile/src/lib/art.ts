import gallery from '@shared/gallery.json'

const artwork: Record<string, number> = {
  '/design1.png': require('../../../frontend/public/design1.png'),
  '/design10.png': require('../../../frontend/public/design10.png'),
  '/design11.png': require('../../../frontend/public/design11.png'),
  '/design13.png': require('../../../frontend/public/design13.png'),
  '/design14.png': require('../../../frontend/public/design14.png'),
  '/design17.png': require('../../../frontend/public/design17.png'),
  '/design18.png': require('../../../frontend/public/design18.png'),
  '/design22.png': require('../../../frontend/public/design22.png'),
  '/design25.png': require('../../../frontend/public/design25.png'),
  '/design28.png': require('../../../frontend/public/design28.png'),
  '/design4.png': require('../../../frontend/public/design4.png'),
  '/design6.png': require('../../../frontend/public/design6.png'),
}
export const samples = gallery.map((item) => ({ ...item, image: artwork[item.src] }))
export const campaigns = [
  { title: 'Emerald', detail: 'Nocturne', image: require('../../../frontend/public/hero0.png') },
  { title: 'Pearl', detail: 'Reverie', image: require('../../../frontend/public/hero1.png') },
  { title: 'Ruby', detail: 'Heritage', image: require('../../../frontend/public/hero2.png') },
]
