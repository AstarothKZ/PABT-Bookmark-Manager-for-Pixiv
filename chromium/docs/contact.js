"use strict";
// Local documentation and the About tab share this user-initiated action.
for(const button of document.querySelectorAll("button.copyEmail")){
  const address=button.textContent.trim();
  const feedback=document.createElement("span");
  feedback.setAttribute("role","status");
  button.append(feedback);
  let reset;
  button.addEventListener("click",async()=>{
    try{
      await navigator.clipboard.writeText(address);
    }catch{
      window.prompt(button.title,address);
      return;
    }
    const language=document.documentElement.lang.split("-")[0];
    feedback.textContent={ru:"Адрес скопирован",ja:"コピーしました",zh:"已复制邮箱地址"}[language]||"Email copied";
    clearTimeout(reset);
    reset=setTimeout(()=>{feedback.textContent="";},2000);
  });
}
