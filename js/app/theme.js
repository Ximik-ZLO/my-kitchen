const KEY='vp-kitchen-theme';
export function readTheme(){try{return localStorage.getItem(KEY)==='light'?'light':'dark'}catch{return 'dark'}}
export function setTheme(theme){const value=theme==='light'?'light':'dark';try{localStorage.setItem(KEY,value)}catch{}document.body.classList.toggle('light',value==='light');const logo=document.querySelector('#vpLogo');if(logo)logo.src='./assets/logo-'+value+'.png';return value;}
