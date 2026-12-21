import {readTheme} from './theme.js?v=2.1.0';
const light=readTheme()==='light';document.documentElement.classList.toggle('light',light);document.querySelector('#logo404').src='/assets/logo-'+(light?'light':'dark')+'.png';
// Demo flag is propagated only in loopback environment; physical 404 is otherwise independent.
if(['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('demo')==='1')for(const a of document.querySelectorAll('[data-go]'))a.href='/?demo=1#/'+(a.dataset.go==='home'?'home':'recipes');
