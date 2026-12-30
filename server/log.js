/** One JSON object per line, which log tools can read. */
const write = (level) => (msg, fields = {}) => console.log(JSON.stringify({ time: new Date().toISOString(), level, msg, ...fields }));
module.exports = { info: write('info'), error: write('error') };
