const jsforce = require('jsforce');

const conn = new jsforce.Connection({
  loginUrl: process.env.SF_INSTANCE_URL || 'https://login.salesforce.com/'
});

const username = process.env.SF_USERNAME;
const password = (process.env.SF_PASSWORD || '') + (process.env.SF_SECURITY_TOKEN || '');

conn.login(username, password).then((userInfo) => {
  process.stdout.write(JSON.stringify({
    accessToken: conn.accessToken,
    instanceUrl: conn.instanceUrl,
    orgId: userInfo.organizationId,
    userId: userInfo.id
  }) + '\n');
}).catch((err) => {
  process.stderr.write('Login failed: ' + err.message + '\n');
  process.exit(1);
});
