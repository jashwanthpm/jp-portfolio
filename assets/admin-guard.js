(function(){
 'use strict';
 var target=location.pathname+location.search+location.hash;
 var login='/admin/editor.html?return='+encodeURIComponent(target),token='';
 try{token=String(localStorage.getItem('jp_tok')||'').trim()}catch(e){}
 if(!/^jpt_/.test(token))document.documentElement.style.visibility='hidden';
 function go(){location.replace(login)}
 if(!token){go();return}
 /* team members are checked by /assets/team.js */
 if(/^jpt_/.test(token))return;
 fetch('https://kcihpkcpmklzytbsekhy.supabase.co/functions/v1/jp-enquiries?action=auth_check',{method:'GET',headers:{apikey:'sb_publishable_nM8A5AzPXGZn_7phEIEy5Q_WommbEkU',Authorization:'Bearer '+token},cache:'no-store'})
 .then(function(r){if(r.ok){document.documentElement.style.visibility='visible';return}try{localStorage.removeItem('jp_tok')}catch(e){}go()})
 .catch(function(){go()});
})();