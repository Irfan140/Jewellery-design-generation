const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')
const config = getDefaultConfig(__dirname)
// Watch only the public artwork and common client code outside this app.
config.watchFolders.push(
  path.resolve(__dirname, '../shared'),
  path.resolve(__dirname, '../frontend/public'),
)
module.exports = config
