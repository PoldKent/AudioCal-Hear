const {test,expect}=require('@playwright/test');

async function seedTwoProfiles(page){
 await page.goto('/');
 await page.evaluate(async()=>{
  const {createHear3CatalogStore}=await import('/src/hear3/catalog-backup-store.mjs');
  const store=createHear3CatalogStore(),base=store.load();
  const makeProfile=(id,deviceId,name)=>({id,deviceId,name,graphicEq:{
   type:'graphic',deviceId,bands:[
    {id:'band-125',frequencyHz:125,source:'manual'},
    {id:'band-500',frequencyHz:500,source:'manual'},
   ],
  }});
  const catalog={
   catalogVersion:1,
   devices:[{id:'device-1',name:'Primer equipo',category:'headphones'},
    {id:'device-2',name:'Equipo más reciente',category:'car'}],
   profiles:[makeProfile('profile-1','device-1','Primer perfil'),
    makeProfile('profile-2','device-2','Perfil más reciente')],
   results:[
    {id:'result-old',profileId:'profile-1',capturedAt:1710000000000,
     status:'inconclusive',provenance:'manual',originalEq:[],currentEq:[],
     observations:[],editHistory:[]},
    {id:'result-new',profileId:'profile-2',capturedAt:1790000000000,
     status:'inconclusive',provenance:'manual',originalEq:[],currentEq:[],
     observations:[],editHistory:[]},
   ],
   activeProfileId:'profile-1',
  };
  store.save(catalog,{expectedRevision:base.revision});
 });
}
test('returning user retains saved results without a distracting dashboard or rewriting active profile',async({page})=>{
 await seedTwoProfiles(page);
 await page.reload();
 await expect(page.getByTestId('focus-begin')).toBeVisible();
 await expect(page.locator('#recent-profile,#profile-count,#eq-count')).toHaveCount(0);
 await page.locator('#ajustes > summary').click();
 await page.getByRole('link',{name:'Resultados guardados'}).click();
 await expect(page).toHaveURL(/\/hear3-library\/$/);
 await expect(page.getByTestId('summary')).toContainText('2 dispositivos, 2 perfiles, 2 resultados');
 const actual=await page.evaluate(async()=>{
  const {createHear3CatalogStore}=await import('/src/hear3/catalog-backup-store.mjs');
  return createHear3CatalogStore().load().catalog.activeProfileId;
 });
 expect(actual).toBe('profile-1');
});
