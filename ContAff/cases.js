'use strict';
(()=>{
const by=id=>document.getElementById(id);
const cases={
 bottle:{title:['Bottle body','Bottle pump'],photos:['A hand wraps around the body of a white pump bottle.','A hand holds the same white bottle by its pump.'],intro:'In A, the hand wraps around the bottle body. In B, it holds the pump. The frame-specific contact target moves with the hand.'},
 bowl:{title:['Bowl contact A','Bowl contact B'],photos:['A hand makes contact with the white bowl on a newspaper-covered surface.','A hand touches the white bowl on a blue-covered surface.'],intro:'Across the two bowl interactions, the contact target shifts from the left side of the canonical surface to the right. The signed difference isolates the regions that changed.'}
};
let key='bottle';const buttons=[...document.querySelectorAll('[data-case]')];
function sync(){const sample=cases[key],model='ours',name='ContAff-Bind';
 const set=(id,row,col,alt)=>{const im=by(id);im.src='media/interactions/'+key+'-'+row+'-'+col+'.png';im.alt=alt};
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.case===key)));by('case-intro').textContent=sample.intro;
 ['a','b'].forEach((r,i)=>{by('name-'+r).textContent=sample.title[i];set('rgb-'+r,r,'rgb',sample.photos[i]);set('gt-'+r,r,'gt','Ground-truth 3D contact for '+key+' interaction '+r.toUpperCase());set('model-'+r,r,model,name+' 3D contact for '+key+' interaction '+r.toUpperCase())});
 set('gt-delta','delta','gt','Ground-truth signed change for the '+key+' pair, A minus B');set('model-delta','delta',model,name+' signed change for the '+key+' pair, A minus B');document.querySelectorAll('[data-model-label]').forEach(e=>e.textContent=name);
}
buttons.forEach(b=>b.addEventListener('click',()=>{key=b.dataset.case;sync()}));
})();
