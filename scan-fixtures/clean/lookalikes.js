// TEST DATA: a scanner should report nothing here. MD5, SHA-1 and RSA in a comment are not findings.
const crypto = require('crypto');

exports.universalLink = 'https://example.com/diversity';
exports.desk = { describe: 'the desk near the door', parsable: true };
exports.checksum = (text) => crypto.createHash('sha256').update(text).digest('hex');
