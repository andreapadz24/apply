import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shouldShowAppleInstallAdvice} from '../lib/apply/pwa-install.ts';

const openedInSafari={mobileEdition:true,standalone:false,dismissed:false,platform:'iPhone',userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)',maxTouchPoints:5};
test('Apple mobile browser warns to install before adding records, but not after install or dismissal',()=>{
 assert.equal(shouldShowAppleInstallAdvice(openedInSafari),true);
 assert.equal(shouldShowAppleInstallAdvice({...openedInSafari,standalone:true}),false);
 assert.equal(shouldShowAppleInstallAdvice({...openedInSafari,dismissed:true}),false);
});
test('iPad desktop-style user agent receives the same advice, but desktop and Android do not',()=>{
 const ipad={...openedInSafari,platform:'MacIntel',userAgent:'Macintosh',maxTouchPoints:5};
 assert.equal(shouldShowAppleInstallAdvice(ipad),true);
 assert.equal(shouldShowAppleInstallAdvice({...ipad,maxTouchPoints:0}),false);
 assert.equal(shouldShowAppleInstallAdvice({...openedInSafari,platform:'Linux armv8l',userAgent:'Android Chrome'}),false);
 assert.equal(shouldShowAppleInstallAdvice({...openedInSafari,mobileEdition:false}),false);
});
