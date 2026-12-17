'use client'

import { useEffect } from 'react'

export default function PwaRegister() {
  useEffect(() => {
    type PromptEvent=Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
    type InstallWindow=Window & {__rsmsInstallPrompt?:PromptEvent|null};
    const promptHandler=(event:Event)=>{
      event.preventDefault()
      ;(window as InstallWindow).__rsmsInstallPrompt=event as PromptEvent
      window.dispatchEvent(new Event('rsms-install-ready'))
    }
    const installedHandler=()=>{
      ;(window as InstallWindow).__rsmsInstallPrompt=null
      window.dispatchEvent(new Event('rsms-install-ready'))
    }
    window.addEventListener('beforeinstallprompt',promptHandler)
    window.addEventListener('appinstalled',installedHandler)

    let loadHandler:(()=>void)|undefined;
    if ('serviceWorker' in navigator) {
      const register=async()=>{
        try {
          const registration=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'})
          await registration.update()
        } catch {}
      }
      if(document.readyState==='complete') register()
      else {loadHandler=register;window.addEventListener('load',register,{once:true})}
    }

    return()=>{
      if(loadHandler)window.removeEventListener("load",loadHandler)
      window.removeEventListener('beforeinstallprompt',promptHandler)
      window.removeEventListener('appinstalled',installedHandler)
    }
  },[])
  return null
}
