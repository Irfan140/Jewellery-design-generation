// EAS supplies APP_VARIANT through each build profile. Local Metro defaults to dev.
const variants = {
  dev: { label: ' Dev', suffix: 'dev' },
  prev: { label: ' Preview', suffix: 'prev' },
  prod: { label: '', suffix: '' },
}

module.exports = ({ config }) => {
  const variant = process.env.APP_VARIANT ?? 'dev'
  if (!Object.hasOwn(variants, variant)) throw new Error('APP_VARIANT must be dev, prev or prod')
  const { label, suffix } = variants[variant]
  const id = 'com.irfan140.jdgstudio' + (suffix ? '.' + suffix : '')
  return {
    ...config,
    name: config.name + label,
    scheme: config.scheme + (suffix ? '-' + suffix : ''),
    ios: { ...config.ios, bundleIdentifier: id },
    android: { ...config.android, package: id },
  }
}
