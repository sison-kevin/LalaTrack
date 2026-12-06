import { getBrandIconDataUri } from '../util/brandIcon'

export default function BrandIcon({ theme = 'terminal' }) {
  return <img className="brand-mark" src={getBrandIconDataUri(theme)} alt="" />
}
