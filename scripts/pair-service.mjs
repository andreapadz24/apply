import {distribution} from './distribution.mjs';
const config=distribution(process.env);
const testing=process.env.APPLY_TEST_RELAY==='1';
export const endpoint=testing?'ws://127.0.0.1:49782':config.endpoint;
if(!testing&&endpoint&&!/^wss:\/\/[a-z0-9.-]+$/.test(endpoint))throw Error('Use a fixed secure signaling host');
export const pairDefine={
 __APPLY_REPO__:JSON.stringify(process.env.APPLY_GITHUB_PROJECT||''),
 __APPLY_INSTALL_URL__:JSON.stringify(config.mobile),
 __APPLY_PAIR_SERVICE__:JSON.stringify(endpoint)};
