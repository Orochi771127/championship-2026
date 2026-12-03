const path = require('node:path');
// Tests stage their artifacts outside tracked acceptance evidence. Publishing
// an acceptance refresh is an explicit file operation after the gate passes.
module.exports = function browserQaOutput(relative) {
  return path.resolve(process.env.CHAMPIONSHIP_QA_OUTPUT_ROOT || '.tmp/browser-qa', relative);
};

// The scheduled title check-in is optional system mail. Acknowledge exactly
// that mail through the ordinary UI; never dismiss a tutorial, a choice, or
// an unrelated blocking modal just to make a browser gate pass.
const titleCheckinMessages=Object.freeze([
  "頭銜賽報到鐘聲響起！快去競技場檢錄吧！",
  "Registration gates are open — time to sign up for battle!"
]);
const titleCheckinSelector = '#cm-root[data-active-screen="RAISING_HOME"] .int-rh2-letter[data-system="true"][role="dialog"]:visible';
module.exports.titleCheckinMessages=titleCheckinMessages;
module.exports.titleCheckinSelector=titleCheckinSelector;
module.exports.waitForRaisingControl=async (page,target,{timeout=90000}={})=>{
  const end=Date.now()+timeout, remaining=()=>Math.max(1,end-Date.now());
  const textPattern=new RegExp("^("+titleCheckinMessages.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")$");
  const notice=page.locator(titleCheckinSelector).filter({has:page.locator(".int-rh2-letter__text").filter({hasText:textPattern})});
  const ack=notice.locator("button.int-rh2-letter__ack:not(:disabled)");
  await target.or(ack).first().waitFor({state:"visible",timeout:remaining()});
  if(await ack.isVisible()){
    await ack.click({timeout:remaining()});
    await notice.waitFor({state:"hidden",timeout:remaining()});
  }
  await target.waitFor({state:"visible",timeout:remaining()});
};
