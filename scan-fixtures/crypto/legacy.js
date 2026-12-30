// TEST DATA: weak on purpose. Nothing in the app uses this file.
const crypto = require('crypto');

exports.fingerprint = (text) => crypto.createHash('md5').update(text).digest('hex');
exports.signingKey = () => crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
exports.keyExchange = () => crypto.createECDH('prime256v1');
