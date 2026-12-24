'use strict';
// Each row lists the wrong choices in original bank order, skipping the key.
// This order is pinned by scripts/item-baseline.json. Never use rendered rank.
// A reason describes what the choice implies, not what the learner was thinking.
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.QuantFeedback=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const rows={},bridges={};
 function topic(id,entries,ideas){
  rows[id]=entries;
  Object.assign(bridges,ideas);
 }
 const isotope=['Prootonite arvu muutus annaks uue elemendi. Isotoopidel on sama järjenumber.','Mõlemad aatomid on neutraalsed. Mõlemal võrdub elektronide arv prootonite arvuga.','Sama elemendi aatomitel on sama arv prootoneid ja neutraalsetena ka sama arv elektrone.'];
 const negative='Selline elektronide ülekaal annaks negatiivse laengu. Positiivsel ioonil on elektrone vähem kui prootoneid.';
 const neutral='See arv vastab neutraalsele aatomile. Positiivse iooni saamiseks tuleb loovutatud elektronid maha arvata.';
 const lost='See on loovutatud elektronide arv. Lahuta see algsest arvust, et leida allesjäänud elektronid.';
 const massN='Massiarv loeb prootonid ja neutronid kokku. Neutronite leidmiseks lahuta prootonid.';
 const nuclear='Elektronide loovutamine jätab tuuma samaks. Prootonite arv peab võrduma järjenumbriga.';
 const gained='See elektronide arv vastaks elektronide loovutamisele. Aniooni moodustumisel elektronide arv suureneb.';
 const nIsZ='Järjenumber näitab prootonite arvu. Neutronite arvu annab massiarvu ja järjenumbri vahe.';
 const swapped='See valik vahetab prootonite ja neutronite arvu. Prootonite arvu annab järjenumber.';
 const massZ='Massiarv hõlmab ka neutroneid. Ainult järjenumber näitab prootonite arvu.';
 topic('atomic_structure_ions',[
 [negative,'10 prootoniga tuum kuuluks neoonile. Naatriumi tuumas on ka pärast ioniseerumist 11 prootonit.','12 prootonit tähendaks magneesiumi. Laeng +1 tekib ühe elektroni loovutamisel.'],
 isotope,[neutral,negative,lost],
 [nIsZ,gained,'19 neutronit annaks kloori massiarvuks 36. 17 elektroni tähendaks neutraalset aatomit.'],
 [nuclear,'18 prootoni korral oleks tegemist argooniga. Kaltsiumi 20 prootonit jäävad tuuma alles.',negative],
 [swapped,massN,massZ],
 [negative,nuclear,massN],[negative,nuclear,massN],isotope,
 ['Mõlemal on viis prootonit. Neutronite arv muudab massiarvu, element jääb samaks.','Ülesandes on mõlemad aatomid neutraalsed. Neutronid laengut ei kanna.','Viis prootonit näitavad sama elementi. Erinev massiarv tähendab erinevat isotoopi.'],
 [negative,neutral,lost],
 ['Üks elektron on üle, seega on laengu märk negatiivne.','Laeng oleks null siis, kui elektrone ja prootoneid oleks võrdselt.','Elektronide laengule liitub ka 17 prootoni positiivne laeng.'],
 [swapped,massN,massZ],[swapped,massN,'10 elektroni ja 8 prootonit annaksid laengu −2. Siin on aatom neutraalne.'],
 [negative,lost,neutral],[negative,neutral,lost],[gained,nIsZ,massN],[gained,nIsZ,massN]
 ],{
 particle_counts_charge:'Joonista tuum ja selle ümber elektronid. Kui 3 prootoni kõrval on 2 elektroni, mis laeng jääb üle?',
 isotope_identity:'Kaks tuuma sisaldavad kumbki 4 prootonit. Ühel on 4 ja teisel 5 neutronit. Kas muutub elemendi nimi või massiarv?',
 cation_electrons:'Kujuta ette kuut plussi ja kuut miinust. Mitu miinust jääb alles, kui eemaldad kaks?',
 anion_and_neutrons:'Joonista kaks eraldi kasti. Tuumas on prootonid ja neutronid, väljas elektronid. Kumb kast elektroni lisandumisel muutub?',
 biological_ion_charge:'Paarita üks prooton ühe elektroniga. Mis märk jääb üle, kui prootoneid on kolm ja elektrone neli?',
 isotope_label_transfer:'Boor-11 järjenumber on 5. Kirjuta kõigepealt tuuma koostis, siis lisa neutraalse aatomi elektronid.'
 });
 const between='See vesinikside ühendaks eri molekule. Siin küsitakse kahe aatomi ühise elektronpaari kohta ühe molekuli sees.';
 const ions='Ioonilise sideme puhul tõmbuvad vastasmärgilised ioonid. Siin jagavad kaks aatomit elektronpaari.';
 const metal='Metallilise sideme korral liiguvad elektronid paljude aatomite vahel. Siin on tegu eraldi molekulidega.';
 const inner='Sellise sideme katkemisel laguneks molekul. Siin jääb iga molekuli koostis samaks.';
 const nucleus='Aatomituuma siduvad jõud toimivad tuuma sees. Molekulide eemaldumisel tuumad ei muutu.';
 const crystal='Selles kristallis pole vesinikku ega eraldi molekule. Vaata naaberioonide laenguid.';
 const equal='Täpselt võrdne jaotus tähendaks mittepolaarset sidet. Polaarses sidemes tõmbab üks aatom elektronpaari tugevamalt.';
 const proton='Keemilise sideme tekkimisel muutub elektronide jaotus. Elektronid säilitavad oma negatiivse laengu.';
 const disappear='Ühine elektronpaar jääb sidemesse. Tugevam tõmme nihutab selle ühe aatomi poole.';
 const cancel='Joonista mõlema sideme jaoks nool. Võrdse pikkusega vastassuunalised nooled annavad kokku nulli.';
 const charge='Osalaengud näitavad elektronide jaotust. Molekuli kogulaeng ei muutu, kui elektronid jaotuvad ümber.';
 const intact='Dipoolide summa võib olla null ka siis, kui mõlemad kovalentsed sidemed jäävad alles.';
 const free='Osalaeng tekib elektronpaari ebaühtlasest jaotusest. Aatom jääb molekuli koosseisu.';
 topic('bonding_polarity',[
 [ions,between,metal],
 [crystal,'Ühised elektronpaarid on kovalentse sideme tunnus. NaCl koosneb Na⁺ ja Cl⁻ ioonidest.','Mõlemad tuumad on positiivsed ja tõukuvad. Kristallis tõmbuvad eri märgiga ioonid.'],
 [proton,equal,disappear],
 [free,'Ka CO₂ sisaldab hapnikku, kuid selle sirges molekulis dipoolid tasakaalustuvad. Kontrolli kuju.','Hapnik tõmbab ühiseid elektrone enda poole. Ilma elektronideta puuduks ka ühine elektronpaar.'],
 [charge,cancel,intact],[inner,nucleus,metal],[between,ions,metal],[between,ions,metal],
 ['Samamärgilised laengud tõukuvad. Naaberioonid on siin eri märgiga.','Siin on tegemist laetud ioonidega. Vastasmärgilised ioonid tõmbuvad elektrijõu mõjul.','Ühtlane jagamine ei selgita positiivse ja negatiivse iooni tõmbumist.'],
 [crystal,'MgO valem näitab ioonide arvulist suhet kristallis. Kristall koosneb korduvast ioonvõrest.','Mg²⁺ ja O²⁻ tähised näitavad, et osakesed on laetud.'],
 [cancel,charge,intact],[cancel,charge,'Sirge kuju võimaldab dipoolidel tasakaalustuda. Kumbki Be–Cl side on siiski polaarne.'],
 [inner,nucleus,metal],[inner,nucleus,metal],[equal,disappear,'B tõmbab elektrone nõrgemini. Elektronpaar paikneb keskmiselt tugevama tõmbega A pool.'],
 ['Hapnik tõmbab elektrone tugevamalt. Suurema elektrontihedusega ots saab osalaengu δ−.',proton,equal],
 [free,charge,'Molekuli kuju kirjeldab kahe olemasoleva kovalentse sideme vahelist nurka.'],
 ['Koostisest üksi ei piisa. Vaata, millise nurga moodustavad kaks S–O sidet.',free,'Võrdsetest pikkustest üksi ei piisa. Nooltel peaksid olema ka vastassuunad.']
 ],{
 within_between_molecules:'Tee kahe veemolekuli ümber eraldi ringid. Kas küsitud side jääb ühe ringi sisse või ühendab eri ringe?',
 ionic_lattice:'Joonista ruudustikule vaheldumisi + ja −. Kas iga lähim naaber tõmbab või tõukab keskmist iooni?',
 polar_covalent_sharing:'Kujuta elektronpaari kahe inimese vahelise köie märgina. Kuhu liigub märk, kui üks pool tõmbab tugevamalt?',
 shape_and_polarity:'Joonista kaks võrdset noolt V-kujuliselt üles. Külgsuunalised osad tasakaalustuvad. Mis jääb vertikaalsuunas?',
 dipole_cancellation_transfer:'Astu kaks sammu paremale ja kaks vasakule. Kui kaugel alguspunktist oled? Võrdle seda kahe vastassuunalise dipooliga.',
 intermolecular_transfer:'Mõtle vee aurustumisele. Kas auru osake on ikka H₂O? Millised sidemed pidid alles jääma?'
 });
 const inverseM='Molaarmassi jagamisel massiga jääb ühikuks 1/mol. Ainehulga ühik peab olema mol.';
 const productM='Massi ja molaarmassi korrutamine annaks ühiku g²/mol. Jagamisel grammid taanduvad.';
 const oneOne='See arv sobiks moolsuhtega 1 ∶ 1. Võrdle just antud ja otsitava aine kordajaid.';
 const flipped='See tulemus vastab pööratud suhtele. Pane otsitava aine kordaja lugejasse ja antud aine kordaja nimetajasse.';
 const gram='See tulemus rakendab kordajate suhet otse grammidele. Teisenda esmalt lähteaine mass moolideks.';
 const molecule='See on molekulide ainehulk. Igas molekulis on mitu küsitud aatomit.';
 const divide='Jagamine leiaks molekulide hulga aatomite hulgast. Siin liigud molekulidelt aatomitele.';
 const both='See arv hõlmab mõlemat saadust kokku. Vali ainult küsitud saaduse kordaja.';
 topic('moles_stoichiometry',[
 [inverseM,'Pool mooli glükoosi kaaluks 90 g. Võrdle seda proovi 9 grammiga.',productM],
 [flipped,oneOne,'0,90 mol on kahe lähteaine kulunud moolide summa. Vee koguse määrab vee kordaja 2.'],
 [inverseM,'18 on ühe mooli vee mass grammides. Mitu sellist portsjonit mahub 36 grammi?',productM],
 [oneOne,flipped,'Kordaja 6 tähendab kuut mooli iga glükoosimooli kohta. Korruta antud ainehulk kuuega.'],
 [divide,molecule,'Igas molekulis on kolm aatomit kokku. Hapnikuaatomeid on neist kaks.'],
 ['6,4 g O₂ oleks 0,20 mol. Ühest O₂ molekulist jätkub kahele Mg aatomile, seega on vaja poole vähem O₂ moole.',gram,'9,6 g O₂ oleks 0,30 mol. 0,20 mol magneesiumiga reageerib sellest ainult kolmandik.'],
 [inverseM,productM,'0,020 mol kaaluks 1,2 g. Proov kaalub kümme korda rohkem.'],
 [oneOne,flipped,'Kolm on lähteainete kordajate summa. Saaduse CO₂ ees seisab kordaja 2.'],
 [flipped,'Kahe mooli ammoniaagi saamiseks kulub kolm mooli vesinikku. Tuleb ka kolmega jagada.','0,20 mol on reaktsiooniks vajalik lämmastiku kogus. Ammoniaaki tekib sellest kaks korda rohkem.'],
 [divide,molecule,'See vastaks kahele H aatomile molekulis. Metaanis näitab indeks 4 nelja H aatomit.'],
 [molecule,divide,'Kaks H aatomit on näiteks vees. NH₃ indeks näitab kolme H aatomit.'],
 [gram,'64 g O₂ on 2 mol. Kahe mooli H₂ kohta piisab ühest moolist O₂.',flipped],
 [gram,'14,2 g Cl₂ on 0,20 mol. Kloori tuleb võtta iga kahe Al mooli kohta kolm mooli.','42,6 g on 0,60 mol Cl₂. Kordaja 3 käib kahe Al mooli kohta, seega jaga ka kahega.'],
 [oneOne,flipped,both],[oneOne,flipped,both]
 ],{
 mass_to_moles:'Üks portsjon kaalub 20 g. Mitu sellist portsjonit saad 5 grammist? Mõtle, kas vastus peab olema suurem või väiksem kui üks.',
 coefficient_ratio:'Joonista iga kordaja kohta üks täpp. Kui ühest täpist saab kaks, mitu saad poolest moolist?',
 respiration_ratio:'Ühes glükoosimolekulis on kuus C aatomit. Mitu CO₂ molekuli läheb vaja, et neile kõigile koht leida?',
 formula_atom_count:'Kirjuta H₂O kaks korda kõrvuti. Loe kõigepealt molekulid, siis ainult H aatomid. Mis arvuga korrutasid?',
 mass_ratio_transfer:'Joonista kolm noolt. Lähteaine grammid → selle moolid → teise aine moolid → selle grammid. Millisel noolel vahetub aine?'
 });
 const timesC='Korrutamisel jääks ühikuks mol · L. Kontsentratsioon näitab, mitu mooli on ühes liitris.';
 const reverseC='Ruumala jagamisel ainehulgaga saad L/mol. Küsitud suhte ühikuks on mol/L.';
 const addC='Moolid ja liitrid kirjeldavad erinevaid suurusi. Moolide arvu ühe liitri kohta näitab jagatis.';
 const mlC='See kogus sobiks sama arvu liitritega. Milliliitreid liitriteks teisendades jaga arv tuhandega.';
 const divC='Kontsentratsiooni jagamisel ruumalaga saad mol/L². Ainehulga leidmisel peavad liitrid taanduma.';
 const divMl='Selles tehtes on ruumala milliliitrites ja jagajas. Teisenda ruumala liitriteks ning korruta kontsentratsiooniga.';
 const rises='Vee lisamisel sama ainehulk jaotub suuremasse ruumalasse. Kontsentratsioon peab vähenema.';
 const stays='Algne kontsentratsioon jääks alles ainult siis, kui lahjendamist ei toimuks.';
 const plus='Antud lõppmaht sisaldab juba algset lahust. Algmahu teist korda liitmine teeb kontsentratsiooni liiga väikeseks.';
 const amount='Kontsentratsioon sobib, aga glükoosi kogus on suurenenud. Vee lisamisel jääb glükoosi moolide arv samaks.';
 const reverseV='See ületab lõppmahtu. Kangemat lähtelahust on vaja vähem kui lahjendatud lahust.';
 const noWater='Kui kogu lõppmaht võtta lähtelahusest, ei jää ruumi veele ning lahus jääb liiga kangeks.';
 topic('concentration_dilution',[
 [timesC,reverseC,addC],[mlC,divC,divMl],
 [reverseC,'Üks liiter näitab ruumala. Selles ühes liitris on 0,10 mol ainet.','0,010 mol/L tähendaks, et liitris on vaid sajandik mooli. Siin on liitris kümnendik mooli.'],
 [rises,stays,plus],[reverseV,'30 mL lähtelahust sisaldaks 0,018 mol. Lõpplahus vajab 0,030 mol.',noWater],
 [plus,amount,rises],[timesC,reverseC,addC],[mlC,divC,divMl],[mlC,divMl,divC],
 [reverseV,noWater,'0,50 on kontsentratsioonide suhe. Pooleks tuleb võtta 100 mL lõppmaht.'],
 [reverseV,'2,0 mL sisaldaks 0,003 mol. Vaja on kümme korda suuremat ainehulka.','31,25 mL sisaldaks ligikaudu 0,047 mol ainet. Lõpplahuse jaoks piisab 0,030 moolist.'],
 [stays,amount,plus],[amount,plus,stays],[rises,stays,plus],[plus,rises,'Mõlemad ruumalad peavad olema samas ühikus. 0,250 L on 250 mL.']
 ],{
 molarity_from_amount:'Pooles liitris on 1 mol. Mitu niisugust poolt liitrit mahub ühte liitrisse? Kui palju ainet oleks kokku?',
 amount_with_unit_conversion:'250 mL täidab veerandi liitrisest pudelist. Milline osa pudeli ainehulgast on selles koguses?',
 dilution_final_volume:'Kujuta sama kümmet täppi kaks korda suuremas kastis. Kuidas muutub täppide arv ühe ruumalaühiku kohta?',
 stock_volume_transfer:'Kui lähtelahus on kolm korda kangem, siis millise osa lõppmahust peaks see täitma? Lisa vett kuni vajaliku lõppmahuni.',
 dilution_amount_conservation:'Pane klaasi üks suhkrutükk ja lisa vett. Mis jäi samaks ja mis muutus, kas suhkrukogus või magusus ühe lonksu kohta?'
 });
 const small='Väiksemas ühikus on mõõtarv suurem. Üks suurem ühik sisaldab siin tuhandet väiksemat.';
 const large='Suuremas ühikus peab mõõtarv vähenema. Jaga tuhandega.';
 const hundred='Siin on mõõtarv muutunud sada korda. Vaja on kolme komakohta ehk tuhandekordset muutust.';
 const ten='Ühest komakohast ei piisa. Ühikute suhe on siin 1000.';
 const big='Mõõtarv on kümme korda liiga suur. Kontrolli, et koma liiguks täpselt kolm kohta.';
 const tiny='Kontrolli komakohti. Tuhandega teisendamine nihutab koma kolm kohta ja siin on tulemus kümme korda liiga väike.';
 const square='Pindala sõltub kahest pikkusest. Jagades mõlemad tuhandega, jagad pindala miljoniga.';
 const liter='See arv väljendab mahtu liitrites. Kuupsentimeetritel ja milliliitritel on sama suurus.';
 const cubic='1 cm³ on juba täpselt 1 mL. Kümnega korrutamine annaks kümnekordse mahu.';
 const cubeK='Ühes liitris on 1000 mL. Üks kuupsentimeeter on ainult tuhandik liitrit.';
 topic('units_scale',[
 [ten,large,hundred],['See arv on meetrites. Millimeetrites on mõõtarv meetrite omast tuhat korda suurem.',hundred,large],
 [small,ten,hundred],[small,hundred,ten],
 ['See on ühe külje pikkus millimeetrites. Korruta kaks küljepikkust omavahel.',square,'4 mm² vajaks 2 mm külge. 200 µm on alla ühe millimeetri.'],
 [cubic,liter,cubeK],[hundred,large,ten],[hundred,tiny,large],
 [ten,'See on pikkus meetrites. Vaja on millimeetreid.','Mõõtarv jäi samaks. Üks millimeeter sisaldab tuhandet mikromeetrit.'],
 [hundred,tiny,large],[square,'See on ühe millimeetri pikkus meetrites. Pindala saamiseks korruta kaks külge millimeetrites.','100 mm² ruudu külg oleks 10 mm. Vaata antud külje pikkust.'],
 ['Külgede summa kirjeldab pikkust. Pindala jaoks korruta 0,3 mm ja 0,4 mm.',square,'Mõlemad küljed on kümnendikes. Kolm kümnendikku korda neli kümnendikku annab kaksteist sajandikku.'],
 [cubeK,liter,cubic],['Kümnega jagades muutub maht liiga väikeseks. Mõlemad ühikud tähistavad sama ruumala.',cubic,liter],
 [small,hundred,ten],[big,small,hundred],[small,hundred,ten],[hundred,big,small]
 ],{
 volume_prefix:'Kui liiter jagada tuhandeks võrdseks osaks, kui suur osa liitrist on üks selline 1 mL osa?',
 micro_to_milli:'Märgi joonlauale 1 mm. Kui jagad selle tuhandeks võrdseks osaks, mitu mikromeetrit on üks osa?',
 current_prefix:'Pool amprit on pool tuhandest milliamprist. Kas mõõtarv läheb suuremaks või väiksemaks?',
 energy_prefix:'Kilomeeter sisaldab tuhat meetrit. Mida tähendab sama eesliide sõnas kilodžaul?',
 area_conversion:'Joonista 500 µm küljega ruut. Mitu sellist mahub ühe ruutmillimeetri sisse?',
 cubic_volume_conversion:'Üks liiter täidab 10 cm küljega kuubi. Jaga selle 1000 cm³ võrdselt tuhande milliliitri vahel.'
 });
 const Pa='Korrutades saad N · m². Paskal tähendab jõudu ühe ruutmeetri kohta ehk N/m².';
 const Pa100='Pindala on sajandikes. Jagamine näiteks 0,02-ga annab sada korda rohkem kui jagamine 2-ga.';
 const samePressure='Jõud on sama, kuid iga ruutmeetri osa sellest muutub koos toetuspinnaga.';
 const invPressure='Jõud jaguneb pindala peale. Rõhk ja pindala muutuvad vastupidistes suundades.';
 const sqPressure='Antud on juba pindala muutus. Seda tegurit ei tule teist korda rakendada.';
 const flow='See suund viiks õhu madalamalt rõhult kõrgemale. Rõhuvahe ise surub õhku vastassuunda.';
 const sign='Määrav on rõhkude vahe. Kaks positiivset rõhku võivad olla erinevad.';
 const diff='See oleks liikumine väiksema hapniku osarõhu juurest suurema poole. Vaata, kus on lähtekohaks kõrgem osarõhk.';
 const total='Hapniku netoliikumist määrab selle enda osarõhkude erinevus. Kogurõhu teadmisest üksi ei piisa.';
 const air='Ühe gaasi molekulid võivad difundeeruda läbi membraani ka siis, kui segu tervikuna ei voola.';
 const oneMeter='See on ühe meetri paksuse vedelikukihi rõhk. Korruta see sügavuse muutusega meetrites.';
 const g='Korrutis ρh annab massi pindala kohta. Et saada jõud pindala kohta, korruta veel g-ga.';
 topic('pressure',[
 [Pa,Pa100,'4000 Pa ja 0,02 m² annaksid 80 N. Võrdle seda antud jõuga.'],
 [invPressure,samePressure,sqPressure],[Pa,'270 Pa annaks 0,03 m² korral ainult 8,1 N. Rõhu korrutamisel pindalaga peab tulema 90 N.',Pa100],
 ['40 Pa vastaks ainult 0,004 m veekihile. Üks meeter vett lisab 10 000 Pa.',g,'Sügavuse muutusega jagamisel suureneks rõhuvahe õhemas kihis. Tegelikult mõjub paksema veekihi raskus tugevamalt.'],
 [flow,sign,'Avatud õhutees piisab selle mudeli korral rõhkude võrdlemisest.'],[diff,total,air],
 [Pa,Pa100,'560 Pa korral mõjuks 0,04 m² pinnale vaid 22,4 N. Kontrolli korrutist pS.'],
 [samePressure,invPressure,sqPressure],[invPressure,samePressure,sqPressure],[flow,sign,'Võrdne liikumine mõlemas suunas tähendaks nulliga võrdset netovoolu. Siin on vahe 2 kPa.'],
 [flow,'Ka 3 kPa erinevus tekitab avatud ventiilis õhuvoolu.','Kui vahetada anumate nimed, jäävad rõhud ja õhu liikumine samaks.'],
 [diff,sign,air],[diff,total,air],[g,oneMeter,'10 Pa vastaks 1 mm veekihile. Antud muutus on 100 mm.'],
 [g,'48 000 Pa vastaks 6 m muutusele. Siin lisandub alla ühe meetri õli.',oneMeter]
 ],{
 force_area_pressure:'Kujutle 0,02 m² pinda. Mitu sellist mahub ühte ruutmeetrisse? Kuidas muutuks jõud samal rõhul?',
 pressure_area_relation:'Kumb vajub sama koormaga lumme sügavamale, kas kitsas saabas või lai suusk? Kummal on rõhk suurem?',
 hydrostatic_difference:'Kujuta enda kohal ühe ruutmeetri põhjaga veesammast. Mis juhtub samba raskusega, kui selle kõrgus kahekordistub?',
 bulk_flow_direction:'Märgi toru otstesse rõhud ja tõmba nool suuremast arvust väiksema suunas. Mis muutub, kui rõhud võrdsustuvad?',
 partial_pressure_diffusion:'Kata teiste gaaside näidud kinni. Kummal pool on just hapniku osarõhk suurem?'
 });
 const powTimes='Korrutamine annab J · s. Võimsus kirjeldab ühe sekundi osa kogu energiast ehk J/s.';
 const powRev='Aeg jagatud energiaga annaks sekundid ühe džauli kohta. Vatt tähendab džaule ühe sekundi kohta.';
 const powPlus='Aega ja energiat ei saa omavahel liita. Jaga energia sekundite vahel.';
 const powMinus='Sekundeid ei saa džaulidest lahutada. Jaga džaulid sekundite arvuga.';
 const powUnits='Džaul näitab energiakogust. Vatt näitab, mitu džauli kantakse üle sekundis.';
 const workDiv='Jagamisel saad N/m. Töö ühik on N · m, sest iga läbitud meeter lisab sama palju tööd.';
 const workSum='Njuutoneid ja meetreid ei saa liita. Samasuunalise jõu ja nihke korral korruta nende suurused.';
 const workSub='Njuutonite ja meetrite vahet ei saa arvutada. Töö leidmiseks läheb vaja korrutist.';
 const waste='See on kasutamata energia osakaal. Kasuteguri jaoks võta lugejasse kasulik väljund.';
 const over='Üle 100% tähendaks, et kasulik väljund ületab sisendi. Jaga väljund sisendiga.';
 const oppositeTime='See kajastab aegade suhet. Sama töö korral on pikema ajaga masinal väiksem võimsus.';
 const sameTime='Töö on sama, kuid masinad teevad erineva hulga tööd ühes sekundis.';
 const powSquare='Aeg on valemi nimetajas ainult üks kord. Kasuta aegade pöördsuhet ühe korra.';
 topic('energy_power',[
 [powTimes,powRev,powPlus],[powUnits,'N mõõdab jõudu ja m pikkust. Nende korrutis N · m on töö ühik.','Pa on rõhuühik ning kg massiühik. Energia ülekande kiirust mõõdab W.'],
 [workDiv,workSum,workSub],[powTimes,powRev,powPlus],['Arv 4 näitab siin, mitu korda ületab sisend kasulikku väljundit. Kasulik osa on üks neljandik.',waste,over],
 [oppositeTime,sameTime,powSquare],[powTimes,powMinus,powRev],[powTimes,powMinus,powRev],
 [powUnits,'N mõõdab jõudu ja Pa rõhku. Vaata, millised ühikud vastavad džaulile ja vatile.','Energia ühik sobib. Võimsuse ühikus tuleb džaul jagada sekundiga.'],
 ['7 W kirjeldab ülekande kiirust. Ühe sekundi jooksul üle kantud energiakogus on 7 J.',powUnits,'C tähistab kulonit, mis mõõdab elektrilaengut. Siin liigub energia ajaühikus.'],
 [over,'5% sajast džaulist oleks 5 J. Siin on väljund kümme korda suurem.','Sisendi ja väljundi liitmine loeb kasuliku osa kaks korda. Võrdle väljundit sisendiga jagades.'],
 [waste,over,'420 J on soojuskadu. Kasulikku 180 J tuleb võrrelda kogu 600 džauliga.'],
 [oppositeTime,sameTime,powSquare],[oppositeTime,sameTime,'3 sekundit on aegade vahe. Võimsuste võrdlemiseks jaga üks aeg teisega.'],
 ['Tee jagamisel jõuga saaks ühiku m/N. Töö ühik on nende ühikute korrutis N · m.',workSum,workSub],
 [workDiv,workSum,workSub],[powTimes,powMinus,powRev],[powTimes,powMinus,powRev]
 ],{
 power_from_energy_time:'Kujuta 12 džauli kuue võrdse pakina. Kui iga sekund läheb teele üks pakk, mitu džauli on pakis?',
 energy_power_units:'Seade töötab võimsusega 1 W kolm sekundit. Kas 3 kirjeldab üle kantud energiat või võimsust?',
 mechanical_work:'Kui 5 N jõud teeb igal meetril 5 J tööd, mitu niisugust osa tuleb kahe meetri jooksul?',
 power_from_work_time:'Kui ühe sekundiga tehakse 3 J tööd, kui palju tehakse nelja sekundiga? Proovi nüüd sama tehet tagurpidi.',
 efficiency:'Joonista kümme võrdset kasti ja värvi kolm neist kasulikuks energiaks. Mitu protsenti moodustavad need tervikust?',
 energy_vs_power_transfer:'Kaks tõstukit teevad sama töö. Üks lõpetab poole lühema ajaga. Kummal on suurem keskmine võimsus?'
 });
 const chargeProduct='Laengu ja aja korrutis on C · s. Voolutugevus näitab, mitu kulonit läbib punkti sekundis.';
 const chargeDivide='See arv kirjeldab aega ühe kuloni kohta. Ampri ühik C/s seab lugejasse laengu.';
 const chargeAdd='Kuloneid ja sekundeid ei saa liita. Jaga kulonid võrdselt sekundite peale.';
 const dV='Pinge mõõdab energiat ühe kuloni kohta. Korrutades saaksid ühiku J · C.';
 const invV='Laeng jagatud energiaga näitab C/J. Pinge ühik V tähendab hoopis J/C.';
 const subV='Energiast ei saa kuloneid lahutada. Küsimus on selles, kui palju energiat sai iga kulon.';
 const RxU='Takistus piirab voolu. Kui korrutaksime pinge takistusega, kasvaks vool sama pinge juures koos takistusega.';
 const RdivU='Oomide jagamine voltidega annab 1/A. Voolu leidmisel jaga voldid oomidega.';
 const Radd='Volte ja oome ei saa liita. Üks oom tähendab üht volti ampri kohta.';
 const down='Pinge suureneb. Sama takistuse korral peab suurenema ka voolutugevus.';
 const constant='Muutumatuks jääb pinge ja voolutugevuse suhe. Voolutugevus ise muutub koos pingega.';
 const squared='Ruutsõltuvus kehtib siin võimsusele. Voolutugevus kasvab pingega võrdeliselt.';
 const mobile='Ka ioonidel on laeng. Nende suunatud liikumine kannab voolu nagu elektronide liikumine metallis.';
 const UI='Pinge näitab energiat laenguühiku kohta, voolutugevus laengut ajaühiku kohta.';
 topic('electricity',[
 [chargeProduct,chargeDivide,chargeAdd],[dV,invV,subV],[chargeProduct,chargeDivide,'Kulonite ja sekundite vahet ei saa võtta. Jaga kogulaeng sekundite arvuga.'],
 [RxU,RdivU,Radd],[down,constant,squared],[mobile,UI,'Kui kanali ühel poolel on rohkem ioone, võib nende netoliikumine toimuda väiksema kontsentratsiooni poole.'],
 [chargeProduct,chargeDivide,chargeAdd],[invV,'Üks kulon saab siin kõik viis džauli. Laengut ei saa energiale liita.',subV],[dV,subV,invV],
 [down,constant,squared],['2,5 on vana pinge jagatud uuega. Küsitakse uue voolu suhet vanasse.','0,6 näitab, kui suur osa kadus. Küsitakse allesjäänud osa.','4 V on uus pinge. Suhte leidmiseks võrdle seda algse 10 voldiga.'],
 [mobile,'Miinusmärk Cl⁻ juures tähistab kloriidiooni negatiivset laengut.',UI],
 [mobile,'Elektrivoolu jaoks on vaja laengu suunatud liikumist. Neutraalse vee voolust üksi ei piisa.','Kanali läbimisel jääb kaltsiumioonile tema laeng +2.'],
 [RxU,Radd,'Sama mõõtarv ei tähenda, et eri ühikutega suurused taandaksid teineteist nulliks. Jaga 5 V viie oomiga.'],
 [RxU,'Voldid ja oomid on eri ühikud. Nende arvude vahe ei anna voolutugevust.',RdivU]
 ],{
 charge_current:'Kujuta ette, et ühest punktist läheb iga sekund läbi kaks kulonit. Kui palju läheb kolme sekundiga? Kuidas arvutaksid tagasi?',
 energy_per_charge:'Jaga 6 J võrdselt kahe kuloni vahel. Mitu džauli saab kumbki kulon?',
 ohms_law:'Takistil on iga ampri jaoks vaja 4 V. Kui pinget on 12 V, mitu amprit see võimaldab?',
 voltage_current_scaling:'Kirjuta kõrvuti I₁ = U₁/R ja I₂ = U₂/R. Mis taandub, kui jagad teise voolutugevuse esimesega?',
 ionic_current_transfer:'Joonista joone ühele poole kolm plussmärgiga iooni. Kui üks läheb üle joone, kas üle joone liikus ka laeng?'
 });
 const nano='Selles arvus puudub tegur 100. Kirjuta esmalt lainepikkuse mõõtarv kujul a × 10² ja korruta seejärel 10⁻⁹-ga.';
 const signN='Nanomeeter on väga väike osa meetrist. Antud pikkus jääb tublisti alla ühe meetri.';
 const tenN='See lainepikkus on kümme korda liiga pikk. Sadade nanomeetrite korral on astendaja 2 − 9 = −7.';
 const orbit='Kindel ringrada määraks osakese täpse liikumistee. Orbitaal kirjeldab eri kohtades leidmise tõenäosust.';
 const still='Tõenäosusjaotus ei tähenda, et elektron seisaks ühes kindlas kohas paigal.';
 const levels='Seotud elektronil on kindlad lubatud energiatasemed. Asukoha tõenäosusjaotus on neist eraldi mõiste.';
 const exp='Korrutises liida astendajad. Enne kordaja korrastamist on summa −34 + 14 = −20.';
 const hdiv='Jagatis h/f annaks ühiku J · s². Energia leidmisel peab sekund taanduma sageduse ühikuga 1/s.';
 const huge='See on ühe footoni kohta liiga suur energia. Väga väike h ja tegur 10¹⁴ jätavad korrutise astendaja negatiivseks.';
 const nm='Valguse kiirus on meetrites sekundi kohta. Nanomeetritest meetritesse teisendamisel korruta lainepikkus teguriga 10⁻⁹.';
 const third='See on kolmandik vajalikust energiast. Kontrolli, et kiiruse 3,0 × 10⁸ m/s kordaja 3 oleks samuti lugejas.';
 const lambda='Lainepikkusega korrutamisel saaks ühiku J · m². Sageduse leidmiseks jaga valguse kiirus lainepikkusega.';
 const wrongRatio='See on lainepikkuste suhe. Pikema lainepikkuse korral on sagedus väiksem ning energia samuti väiksem.';
 const unchanged='Sama on valguse kiirus. Kui lainepikkus muutub, muutuvad sagedus ja footoni energia.';
 const squareLight='Energia sõltub lainepikkusest pöördvõrdeliselt. Suhet ei tule ruutu tõsta.';
 const htimes='See vastab energia ja Plancki konstandi korrutisele. Sageduse ühik 1/s tekib siis, kui jagad J ühikuga J · s.';
 const hinv='Jagatis h/ΔE annab perioodi sekundites. Sagedus on selle pöördväärtus.';
 const hsign='Kontrolli jagatise astendaja märki. −19 − (−34) annab enne kordaja korrastamist +15.';
 topic('atomic_photons',[
 [nano,signN,tenN],[orbit,still,levels],[exp,hdiv,huge],[nm,third,lambda],[wrongRatio,unchanged,squareLight],[htimes,hinv,hsign],
 ['10 nm peab olema suurem kui 1 nm. Kümnega korrutamisel suureneb astendaja ühe võrra.','See on ühe nanomeetri pikkus meetrites. Küsitakse kümmet nanomeetrit.',signN],
 [nano,signN,tenN],[orbit,still,'Selles jaotuses otsime elektroni asukohta. Tuuma liikumist see ei kirjelda.'],[still,orbit,levels],
 [wrongRatio,unchanged,squareLight],[wrongRatio,unchanged,'Pikema lainega footoni energia on väiksem. Seega peab küsitud suhe jääma alla ühe.'],
 [hsign,htimes,'Astendajate liitmine sobib korrutisele. Energiavahet Plancki konstandiga jagades lahuta astendajad.'],
 [hsign,htimes,hinv],[hdiv,huge,'Jagatis f/h ei anna energia ühikut. Sagedus ja Plancki konstant tuleb korrutada.'],[exp,hdiv,huge],
 [lambda,'See väärtus on liiga suur. Korrutise hc astendaja on −25 ja jagamisel teguriga 10⁻⁶ liitub sellele 6.','See on korrutise hc mõõtarv. Energia leidmiseks tuleb tulemus veel lainepikkusega jagada.'],
 [nm,lambda,third]
 ],{
 photon_nm_to_metre:'Üks miljard nanomeetrit mahub ühte meetrisse. Millise kümne astmega pead nanomeetrid läbi jagama?',
 orbital_probability_model:'Kujuta ette tuhande mõõtmise täpikaarti. Mida ütleb tihedam täpilaik järgmise mõõtmise kohta?',
 photon_energy_from_frequency:'Kirjuta ritta J · s ja 1/s. Millise tehte järel jääb alles ainult J?',
 photon_energy_from_wavelength:'Mitu lainepikkust jõuab ühe sekundiga mööduda? Jaga valguse kiirus lainepikkusega ja mõtle, mida leitud suurus näitab.',
 photon_wavelength_energy_ratio:'Samasse pikkusesse mahub kaks korda pikemaid laineid poole vähem. Mis juhtub sageduse ja energiaga?',
 atomic_transition_frequency:'Kui iga h × f annab ühe footoni energia, siis kummaga tuleb teadaolev energia jagada, et alles jääks f?'
 });
 const countPercent='45 on lõpetanute arv. Protsendi leidmiseks jaga see 60-ga ja korruta sajaga.';
 const complement='See on ülejäänud osa tervikust. Lahuta see osakaal sajast protsendist.';
 const changed='See on suhteline kasv algväärtusest protsentides. Protsendipunktide leidmiseks võta kahe osakaalu vahe.';
 const endRate='See on lõplik osakaal. Muutuse leidmiseks võrdle seda algse osakaaluga.';
 const sumRate='See on kahe osakaalu summa. Protsendipunktides muutust näitab nende vahe.';
 const wholeGroup='See võrdleb rühma kogu valimiga. Küsimus käib ainult määratud alarühma liikmete kohta.';
 topic('fractions_percentages',[
 ['Arv 4 ütleb, mitu kuuelist mahub 24 sisse. Üks neljast võrdsest osast on veerand tervikust.','40% oleks 4 rakku igast kümnest. Siin on üks jagunev rakk iga nelja kohta.',complement],
 ['20% tähendab 20 õpilast iga saja kohta. Siin on õpilasi poolteist korda rohkem.','See oleks pool kõigist õpilastest. 20% on üks viiendik.','See on ülejäänud 80%. Leia rattaga sõitjate arv.'],
 ['9 on idanenud seemnete arv. Selle osa leidmiseks võrdle üheksat kolmekümnega.',complement,'90% tähendaks, et idanenud oleks 27 seemet 30-st.'],
 ['15 on katkestanud inimeste arv. Võrdle hoopis lõpetanute arvu kõigi 60 osalejaga.',countPercent,'60 on osalejate koguarv. Aseta see arv murrujoone alla.'],
 [changed,endRate,'150% võrdleb uut taset algse tasemega. Punktides kasvu leidmiseks lahuta vana tase uuest.'],
 [wholeGroup,'See on tüdrukute osakaal kõigist õpilastest. Nüüd vali tüdrukute seast prillikandjad.','See on ülejäänud 24 õpilase osakaal kogu rühmas. Vaja on võrrelda üheksat tüdrukut 36 tüdrukuga.'],
 ['10 on protsendimäär. Kümnendik arvust 80 on väiksem kui kümnendik sajast.','See tulemus on 80 ja 10 vahe. Kümnendiku leidmiseks tuleb 80 kümnega jagada.','Protsent tähendab sajandikku. Pärast kümnega korrutamist jaga tulemus veel sajaga.'],
 ['15% tähendab 15 lauljat iga saja õpilase kohta. Õpilasi on üle kahe saja.','See on 10% õpilastest. Lisa veel pool sellest kogusest.','See on õpilaste arv pärast 15 lahutamist. Kooris laulab 15 sajandikku kõigist õpilastest.'],
 ['See näitab, mitu korda uus osakaal algsest suurem on. Vaja on nende vahet.',changed,sumRate],
 [endRate,'See arv võrdleb langust lõpptasemega. Protsendipunktides langus on lihtsalt kahe taseme vahe.',sumRate],
 [wholeGroup,'5 on ujuvate laste arv. Leia nende osa kümne lapse seas.','See osakaal saadakse viie ujuva lapse väljajätmisel kogu rühmast. Võrdle ujujaid ainult lastega.'],
 [wholeGroup,'28 on robootikas osalejate arv. Suhtarvu saamiseks jaga see 80-ga.',complement]
 ],{
 part_of_whole:'Joonista neli võrdset sektorit ja värvi üks. Mitu protsenti ühest tervikust on värvitud?',
 percentage_of_quantity:'Leia kõigepealt 1% kogusest, jagades sajaga. Mitu sellist osa on vaja?',
 percentage_points:'Joonista protsendiskaala ja märgi kaks väärtust. Mitu ühikut on nende vahel?',
 conditional_denominator:'Tõmba ring ainult ümber nende inimeste, kelle seast valitakse. Kui palju inimesi on ringi sees kokku?'
 });
 const wholePrice='See võtaks terve esimese koguse hinna ühe eseme või meetri hinnaks. Leia esmalt ühe ühiku hind.';
 const lessTime='Kiiremini liikudes kulub samale teele vähem aega. Jaga algne aeg kiiruse kasvuteguriga.';
 const noChange='Sama jääb läbitav tee. Sama aja jooksul jõuaks suurema kiirusega kaugemale.';
 const proportionA='See oleks pindala pöördsuhe. Suurema pinna kaudu saab sama ajaga üle minna rohkem ainet.';
 const areaFixed='Muutus pindala. Iga lisandunud pinnaosa võimaldab samuti ainel liikuda.';
 const areaSquare='Antud on juba pindala. Ruutu tõstmine oleks vajalik siis, kui kõik pikkused muutuksid sama teguriga.';
 const thick='Paksemat kihti on raskem läbida. Ülekandekiirus väheneb, kui paksus suureneb.';
 const thickFixed='Paksus muudab teekonna pikkust ja mõjutab seetõttu ülekandekiirust.';
 const speedVolume='See on voolukiiruste tegur. Sama koguse juures muutub aeg vastupidises suunas.';
 const timeVolume='Kogus jääb samaks. Kui igas minutis kandub üle rohkem vedelikku, kulub minuteid vähem.';
 topic('proportions',[
 ['Lisandub kaks vihikut hinnaga 2 eurot tükk. Seega tuleb lisada nelja euro väärtuses vihikuid.','See eeldaks hinda 3 eurot vihiku kohta. Kontrolli, kas kolm vihikut maksaks siis 6 eurot.',wholePrice],
 [lessTime,noChange,'Ühtlase liikumise korral kehtib teepikkus = kiirus × aeg. Aeg peab suurema kiiruse korral lühenema.'],
 [proportionA,areaFixed,areaSquare],[thick,thickFixed,'Paksus on valemis esimeses astmes. Jagada tuleb kahega ainult üks kord.'],
 ['Kahekordistumine arvestaks üksnes pindala. Paksus suurenes samuti.','4 on paksuse kasvutegur. See peab asuma jagajas.','Pindala ja paksus mõjuvad vastassuunas. Jagame teguri 2 teguriga 4.'],
 ['Kiirus suureneb kolm korda. See lühendab täitmise aega.',speedVolume,timeVolume],
 ['See on ühe kausta hind. Vaja on kolme kausta koguhinda.','Üks lisakaust maksab 2 eurot. Lisa esialgsele hinnale see summa.',wholePrice],
 ['Lisandub kaks meetrit hinnaga 4 eurot meeter. See lisab hinnale 8 eurot.','35 eurot eeldaks 5-eurost meetrihinda. Viis meetrit maksaks siis 25 eurot.',wholePrice],
 [lessTime,'Kiirus kasvab kaks korda. Seepärast jaga aeg kahega, selle asemel et lahutada kaks minutit.',noChange],
 ['4 km/h kiiruste vahet ei saa minutitele liita. Kiiremal sõidul kulub vähem aega.',lessTime,'10 minutit on võidetud aeg. Leida tuleb kogu uus sõiduaeg.'],
 ['Korrutis annaks neli. Suhtes A/d tegurid 2 ja 2 taanduvad.','See arvestaks üksnes pindala kasvu. Ka paksus kahekordistub.','See arvestaks üksnes paksuse kasvu. Ka pindala kahekordistub.'],
 ['Paksus on jagajas. Poolega jagamine võrdub kahega korrutamisega.','See on vana kiiruse suhe uude. Suurem pind ja õhem kiht mõlemad kiirendavad ülekannet.','See arvestaks ainult pindala kasvu. Õhem kiht suurendab kiirust veelgi.'],
 [speedVolume,timeVolume,'Kahe minutiga peaks voolukiirus olema neli korda suurem. Siin see kahekordistus.'],
 [speedVolume,'1,5 vana aja pikkust tuleb juurde. Uue koguaja leidmiseks lisa ka algne ajaühik.','30 mL/min on kiiruste vahe. Mitu korda muutumist näitab jagatis.'],
 [proportionA,areaFixed,areaSquare],['See oleks vana ja uue pindala suhe. Leida tuleb uue pindala suhe vanasse.','Kolmandik 12-st oleks 4. Antud pindala on 3.','9 cm² näitab pindalade vahet. Suhe tuleb leida jagades.'],
 [thick,thickFixed,'Kihi paksus on nimetajas üks kord. Võta kasvuteguri pöördväärtus.'],
 ['See näitab paksuste suhet. Õhemast kihist pääseb aine läbi kiiremini.','0,4 mm on paksuste vahe. Jaga vana paksus uuega.',thickFixed]
 ],{
 direct_proportion:'Kui kuus eset maksavad 12 eurot, kui palju maksab üks? Mida korrutaksid siis esemete arvuga?',
 inverse_proportion:'Kiirus korda aeg annab teepikkuse. Kui üks tegur kahekordistub, kuidas peab muutuma teine, et korrutis säiliks?',
 area_scaling:'Kujuta üht suurt ava kahe ühesuguse kõrvuti avana. Kui palju läheb sama ajaga läbi mõlemast kokku?',
 thickness_scaling:'Joonista sama lai, kuid poole õhem kiht. Kuidas muutub jagatis, kui jagaja on poole väiksem?',
 combined_scaling:'Muuda kõigepealt ainult pindala. Jaga saadud tegur paksuse muutuse teguriga. Kumb mõju jääb üle?',
 inverse_rate_time:'Üks kraan täidab ämbri 6 minutiga. Kui kaua läheb kahe ühesuguse kraaniga koos?'
 });
 const speedInv='See annab sekundid meetri kohta. Kiirus küsib meetreid ühe sekundi kohta.';
 const speedSub='Meetrite ja sekundite vahet ei saa arvutada. Jaga teepikkus sekundite arvuga.';
 const speedProd='Tee ja aja korrutisel oleks ühik m · s. Kiiruse ühikus m/s on aeg jagajas.';
 const divideAgain='Ruumalaga on juba jagatud. Massi leidmiseks korruta võrrandi mõlemad pooled ruumalaga.';
 const turnOver='Sellise jagatise ühikusse jääks ruumala ruut. Massi leidmiseks korruta.';
 const tTimes='Energia ja võimsuse korrutamisel on ühik J²/s. Sekundite saamiseks jaga džaulid vattidega.';
 const tInverse='See on võimsus jagatud energiaga, mille ühik on 1/s. Aja saamiseks võta pöördväärtus.';
 const tSubtract='Vatte ei saa džaulidest lahutada. Jaga energia ühe sekundiga üle kantava energiaga.';
 const gramsMultiply='Tulemusel oleks ühik g · L. Kontsentratsioonis on liitrid nimetajas.';
 const gramsDivide='See näitaks liitreid grammi kohta. Leida tuleb grammide arv ühe liitri kohta.';
 const gramsSum='Grammid ja liitrid on eri suuruste ühikud. Vaja on massi ja ruumala jagatist.';
 const tLengthTimes='Kiiruse ja teepikkuse korrutis annaks mm²/s. Aja saamiseks jaga teepikkus kiirusega.';
 const tLengthInv='Kiirus jagatud teepikkusega annaks 1/s. Aeg vajab pöördväärtust.';
 const tLengthAdd='Teepikkusele ei saa kiirust liita. Küsi, mitu ühe sekundi teepikkust mahub koguteele.';
 const densityInv='Ruumala jagamine tihedusega annaks mL²/g. Gramme saad siis, kui mL taandub.';
 const densitySmall='Tiheduse jagamisel ruumalaga jääb ühikuks g/mL². Iga milliliiter lisab massi, nii et vaja on korrutist.';
 const densityPlus='Tihedust ja ruumala ei saa liita. Korruta ühe milliliitri mass milliliitrite arvuga.';
 topic('formulas_units',[
 [speedInv,speedSub,speedProd],[divideAgain,turnOver,'Ruumalaga jagamise pöördtehe on korrutamine. Lahutamine jagamist ei tühista.'],
 [tTimes,tInverse,tSubtract],[gramsMultiply,gramsDivide,gramsSum],[tLengthTimes,tLengthInv,tLengthAdd],[densityInv,densitySmall,densityPlus],
 [speedProd,speedSub,speedInv],[speedProd,speedSub,speedInv],
 ['Kahega on juba jagatud. Algse arvu taastab kahega korrutamine.','Näiteks kui a = 3, peab b olema 6. Kontrolli, kas 2/3 sobib.','Lahutamine tühistaks liitmise. Jagamise pöördtehe on korrutamine.'],
 [divideAgain,turnOver,'Ruumala ei saa kontsentratsioonile liita. Milline tehe taandab ühikust g/L liitri?'],
 [tLengthTimes,tLengthInv,tLengthAdd],['4 s jooksul läbib liugur 1,2 mm. Antud tee on sentimeetrites ja kümme korda pikem.','36 sekundiga läbiks liugur 10,8 mm. Antud tee on 12 mm.',tLengthInv],
 [densitySmall,densityPlus,densityInv],[densityInv,densityPlus,densitySmall],
 [tTimes,tSubtract,tInverse],[tTimes,tSubtract,tInverse],[gramsDivide,'Liitreid ei saa grammidest lahutada. Ühe liitri korral jääb mõõtarv jagamisel samaks.',gramsSum],
 [gramsMultiply,gramsSum,gramsDivide]
 ],{
 substitution_speed:'Mõtle viiele ühesugusele sekundile. Kui 20 m jaguneb nende vahel võrdselt, kui pikk on iga osa?',
 rearrange_product:'Proovi arvudega 3 = 12/4. Milline tehe arvudega 3 ja 4 annab tagasi 12?',
 rearrange_time:'Seade kasutab igas sekundis 2 J. Mitu sellist sekundit mahub 10 džauli sisse?',
 substitution_concentration:'Kujuta ette kahte ühesugust pooleliitrist pudelit. Kui kummaski on 2 g ainet, kui palju on ühes liitris kokku?',
 transfer_time_units:'Kirjuta tee ja kiirus sama pikkusühikuga. Mis jääb alles, kui jagad millimeetrid millimeetritega sekundis?',
 transfer_density_mass:'Milliliitri mass on 2 g. Mitu grammi on kolmes niisuguses milliliitris?'
 });
 const halfColors='Kaht värvi on eri kogustes. Võrdne võimalus on igal kuulil, seega loe kuule värvide kaupa.';
 const partial='See võrdleb sobivaid ülejäänutega. Tõenäosuse nimetajasse lähevad kõik võimalikud valikud.';
 const replace='See tulemus sobiks tagasipanemisega. Pärast esimest valikut jääb alles üks objekt vähem.';
 const firstPick='See on esimese valiku õnnestumise tõenäosus. Korruta see teise õnnestumise tõenäosusega pärast esimest õnnestumist.';
 const independentSum='Liitmine ei kirjelda siin korraga täitumist. Mõlema sõltumatu sündmuse toimumiseks korruta tõenäosused.';
 topic('probability_conditions',[
 [halfColors,'Kaks punast viiest annab punase kuuli tõenäosuse. Otsid siniseid.',partial],
 ['6/20 tähendaks prillidega tüdruku valimist kogu klassist. Tüdruku valik on siin juba teada.','8 on poiste arv. Valikus on ainult 12 tüdrukut.','12/20 näitab tüdruku saamise võimalust klassist. Siin on see tingimus juba täidetud.'],
 [independentSum,'See on ühe kulli tõenäosus ühel viskel. Ka teine vise peab andma kulli.','Kahel järjestikusel viskel võib mõlemal tulla kull. See on üks neljast võrdsest võimalusest.'],
 ['Üks neljast sobiks kahe sõltumatu poolitamisega. Teine vanem annab a alati.','Kolm neljast kirjeldaks näiteks vähemalt üht A-d Aa × Aa ristamisel. Siin saab A anda ainult üks vanem.','Esimene vanem võib anda ka a. Siis on järglane aa.'],
 [replace,firstPick,'Pärast esimest punast on teine punane tõenäosusega 1/2. Ka esimene punane peab aga loosiga tulema.'],
 ['See kirjeldab üksnes tunnuse võimalust. Ka tingimus, et sünnib tütar, peab täituma.',independentSum,'See kirjeldab ainult tütre sündi. Vaja on ka tunnuse esinemist.'],
 [halfColors,'Kolm neljast kuulist on kollased. Otsid ainsat rohelist.',partial],
 ['Kümme kaarti ei jagune kolmeks võrdseks rühmaks. Loenda 3, 6 ja 9 kogu kümne kaardi seas.','Seitse kaarti ei jagu kolmega. Otsid ülejäänuid.',partial],
 ['See tõenäosus kehtiks sinise ümmarguse märgi valimisel kõigi kümne seast. Kuju on siin juba teada.','Kuus on kandiliste arv. Valikus on ainult ümmargused märgid.','See on ümmarguse märgi saamise võimalus kogu karbist. Siin on ümmargune märk juba valitud.'],
 ['12/120 kasutab kõiki kooli õpilasi. Valida saab vaid 30 kooriliikme seast.','30/120 on kooriliikmete osa koolis. Kui suur osa kooriliikmetest mängib klaverit?','18 kooriliiget ei mängi klaverit. Vaja on ülejäänud kaheteistkümne osa.'],
 [replace,firstPick,'Pärast ühe rohelise võtmist on kolme kuuli seas ainult üks roheline. Ka esimesel valikul peab tulema roheline.'],
 [replace,firstPick,'3/7 on tühja pileti saamise tõenäosus esimesel tõmbel. Kahe võidu jaoks peab esimene pilet olema võit.'],
 ['See on ühe sündmuse tõenäosus. Mõlemad peavad täituma.',independentSum,'Sõltumatud sündmused saavad koos aset leida. Üks ei välista teist.'],
 ['See kirjeldab ainult vihma võimalust. Ka loosivõit peab aset leidma.','See kirjeldab ainult loosivõitu. Samal päeval peab ka sadama.',independentSum],
 [independentSum,'1/3 on üksnes B tõenäosus. Korruta see veel A tõenäosusega.','2/3 kirjeldab B mittetoimumist. Siin peavad toimuma nii A kui ka B.'],
 ['See võimalus kehtib ühe viske kohta. Ka teine vise peab andma kaheksa.',independentSum,'Kaheksa esimest tulemust saavad igaüks paariks kaheksa teist tulemust. Kokku on 8 × 8 paari.'],
 ['Üks vanem annab alati A ja teine alati a. See teebki kombinatsiooni Aa.','Kui täidad ristamistabeli, saad Aa kõigis neljas ruudus. Igas reas on A ja igas veerus a.','Poolitamine sobiks vanemale, kes saaks anda A või a. Mõlema vanema valik on siin kindel.'],
 ['Üks neljast on bb võimalus. See on ainus sobimatu tulemus.','See hõlmab kahte Bb paari. Tingimusele vastab ka BB.','Mõlemad vanemad võivad anda b. Siis järglasel B puudub.']
 ],{
 equally_likely_outcomes:'Kirjuta kõik võimalikud valikud ükshaaval välja. Mitu neist sobib ja mitu on neid kokku?',
 conditional_group:'Kata kinni kõik, kes valikusse ei kuulu. Kas nimetajas on kogu klass või ainult need, keda saad valida?',
 independent_events:'Joonista ruut, poolita see püstiselt ja seejärel rõhtsalt. Kui suur on mõlema poolitamise järel üks väike ruut?',
 inheritance_outcomes:'Kirjuta ühe vanema võimalikud alleelid veergude ja teise omad ridade kohale. Millised paarid saad ristumiskohtades?',
 dependent_events:'Tee joonis pärast esimest õnnestunud valikut. Mitu sobivat ja mitu võimalikku valikut jääb siis alles?',
 joint_vs_conditional:'Võrdle kaht küsimust. Kas valik on juba piiratud ühe rühmaga või peab ka sellesse rühma sattumine olema juhuslik?'
 });
 const semi='Pindala sobib. Ümbermõõt sisaldab kumbagi küljepikkust kaks korda.';
 const flipPA='Pikkuse ja laiuse korrutis annab pindala. Kõigi servade summa annab ümbermõõdu.';
 const noArea='Ümbermõõt sobib. Pindala leidmiseks korruta kõrvuti asuvate külgede pikkused.';
 const sumArea='Külgi liites leiad kahe serva kogupikkuse. Pindala jaoks korruta külgede pikkused.';
 const perimeter='See arv kirjeldab ümbermõõtu ehk kõigi servade kogupikkust. Pindala mõõdab kaetud pinda.';
 const units='Arv sobib. Pindala ühik peab olema ruutühik.';
 const diagonalD='Kahe külje summa annab tee mööda servi. Otsetee diagonaali mööda on lühem.';
 const diagonalS='See arv näitab diagonaali pikkuse ruutu. Pikkuse saamiseks võta ruutjuur.';
 const diagonalA='See korrutis annab ristküliku pindala. Diagonaali leidmiseks liida hoopis külgede ruudud.';
 const external='See on pöördenurk ehk välisnurk. Sisenurga saad, kui lahutad selle 180 kraadist.';
 const allAngles='See on kõigi sisenurkade summa. Jaga summa võrdsete nurkade arvuga.';
 const tilt='Kaldkülg ei näita aluste vahelist lühimat kaugust. Pindala vajab alusega risti mõõdetud kõrgust.';
 const triangle='Poole võrra väiksem pindala oleks sama aluse ja kõrgusega kolmnurgal. Rööpkülik täidab kaks sellist kolmnurka.';
 topic('plane_geometry',[
 [semi,flipPA,noArea],
 ['Selle nurgaga oleks summa 350°. Nelinurgas jääks puudu 10°.','Selle nurgaga tuleks kokku 380°. Nelinurga nurkade summast on see 20° rohkem.','See oleks puuduva nurga kõrvunurk. 105° lisamisel tuleks kokku 390°.'],
 [sumArea,perimeter,units],[tilt,triangle,perimeter],[diagonalD,diagonalS,diagonalA],[external,'120° on korrapärase kuusnurga nurk. Viisnurgal on üks nurk vähem.',allAngles],
 [semi,flipPA,'Arvud sobivad. Ümbermõõdu ühik on cm ja pindala ühik cm².'],[semi,flipPA,noArea],
 ['See on kolme teadaoleva nurga summa. Veel on vaja leida neljas.','180° on kolmnurga nurkade summa. Nelinurga saab jagada kaheks kolmnurgaks.','Koos kolme täisnurgaga annaks see 330°. Nelinurgal peab kokku olema 360°.'],
 ['See on puuduva nurga kõrvunurk. 110° lisamisel oleks summa 400°.','See on antud kolme nurga summa. Lahuta see nelja nurga summast.','80° lisamisel saaksid 370°. Vähenda neljandat nurka 10° võrra.'],
 [diagonalS,diagonalD,diagonalA],[diagonalD,diagonalA,diagonalS],
 [allAngles,'180° on pool kogusummast. Vaja on üht neljandikku.','Nelja sellise nurga summa oleks vaid 240°.'],
 [external,allAngles,'144° jätaks välisnurgaks 36°. Täispöördeks oleks vaja kümmet sellist nurka.'],
 [sumArea,perimeter,units],[perimeter,sumArea,units],
 [sumArea,triangle,'Aluse ja kõrguse kahekordne summa kirjeldaks samade mõõtmetega ristküliku ümbermõõtu.'],
 [tilt,triangle,'Korrutis 8 × 5 kasutab kaldkülge. Antud kõrgus on mõõdetud risti 12 cm alusega.']
 ],{
 rectangle_perimeter_area:'Kujuta ette lillepeenart. Kas vajad ääre mõõtmiseks nööri või pinna katmiseks ruudukesi? Kumb tehe vastab kummalegi?',
 quadrilateral_missing_angle:'Jaga nelinurk diagonaaliga kaheks kolmnurgaks. Mitu korda 180° saad kokku?',
 rectangle_area_supported:'Joonista 3 cm korda 2 cm ristkülik ruudulisele paberile. Mitu ühikruutu on igas reas ja mitu rida kokku?',
 parallelogram_perpendicular_height:'Lõika mõttes rööpküliku ühelt küljelt kolmnurk ja tõsta see teise otsa. Milline mõõt on nüüd ristküliku kõrgus?',
 pythagorean_diagonal_transfer:'Joonista ristküliku diagonaal. Milline külg on saadud täisnurkse kolmnurga hüpotenuus?',
 regular_polygon_angle_transfer:'Kõnni mööda kujundi serva üks ring. Kokku pöörad 360°. Kui palju pöörad ühes tipus ja kui suur on siis sisenurk?'
 });
 const solutions={
 particle_counts_charge:'Kaks elektroni tasakaalustavad kaks prootonit. Üks pluss jääb üle, seega on laeng +1 e.',
 isotope_identity:'Neli prootonit tähendavad mõlemal juhul berülliumi. Massiarvud on 4 + 4 = 8 ja 4 + 5 = 9.',
 cation_electrons:'Alles on neli miinust. Kuue plussi kõrval jääb üle kaks plussi.',
 anion_and_neutrons:'Muutub ainult elektronide arv. Tuuma koostis ja seega ka massiarv jäävad samaks.',
 biological_ion_charge:'Kolm paari on tasakaalus. Üks elektron jääb üle, seega on ioon negatiivne.',
 isotope_label_transfer:'Tuum sisaldab 5 prootonit ja 11 − 5 = 6 neutronit. Viit prootonit tasakaalustavad 5 elektroni.',
 within_between_molecules:'Ühe H₂O sees seob aatomeid kovalentne side. Eri veemolekule võib omavahel ühendada vesinikside.',
 ionic_lattice:'Lähim naaber on selles ruudustikus vastasmärgiga. Iga selline paar tõmbub.',
 polar_covalent_sharing:'Märk nihkub tugevama tõmbaja poole. Polaarses sidemes on elektronpaar sagedamini elektronegatiivsema aatomi lähedal.',
 shape_and_polarity:'Mõlemad ülespoole suunatud osad liituvad. Nende summa on nullist suurem.',
 dipole_cancellation_transfer:'Jõuad alguspunkti tagasi. Kaks võrdset ja vastassuunalist dipooli annavad vektorsummaks nulli.',
 intermolecular_transfer:'Aurus on endiselt H₂O molekulid. Vee aurustumisel säilivad molekulisisesed O–H sidemed.',
 mass_to_moles:'5 g on veerand 20 grammist. 5 / 20 = 0,25 portsjonit.',
 coefficient_ratio:'Kui suhe on 1 : 2, annab 0,5 mol lähteainet 0,5 × 2 = 1 mol saadust.',
 respiration_ratio:'Igas CO₂ molekulis on üks C aatom. Kuue C aatomi jaoks läheb vaja kuut CO₂ molekuli.',
 formula_atom_count:'Kummaski molekulis on kaks vesinikuaatomit. Kahes molekulis on neid 2 × 2 = 4.',
 mass_ratio_transfer:'Teine nool vahetab ainet. Võrrandi kordajad seovad ainehulki. Esimesel ja viimasel noolel teisendad ühikuid vastava aine molaarmassiga.',
 molarity_from_amount:'Liitrisse mahub kaks poolt liitrit. Sama kontsentratsiooniga lahuses on siis kokku 2 mol.',
 amount_with_unit_conversion:'Ühtlaselt segunenud lahuse igas veerandis on veerand kogu lahustunud aine hulgast.',
 dilution_final_volume:'Täppide koguarv jääb samaks, ühe ruumalaühiku kohta on neid poole vähem.',
 stock_volume_transfer:'Üks kolmandik vajalikust lõppmahust tuleb lähtelahusest. Seejärel lisa vett, kuni saad soovitud kogumahu.',
 dilution_amount_conservation:'Suhkrut on ikka ühe tüki jagu. Samasuurde lonksu satub pärast segamist vähem suhkrut.',
 volume_prefix:'1 mL = 1/1000 L = 0,001 L.',
 micro_to_milli:'Üks osa on 1 µm. Terves millimeetris on 1000 sellist osa.',
 current_prefix:'Väiksemaid ühikuid kulub rohkem. 0,5 A = 500 mA.',
 energy_prefix:'Kilo tähendab tuhandekordset. 1 kJ = 1000 J.',
 area_conversion:'500 µm on pool millimeetrit. Ruute mahub kõrvuti kaks ja ridu kaks, kokku neli.',
 cubic_volume_conversion:'1000 cm³ ja 1000 mL täidavad sama kuubi. Seega 1 cm³ = 1 mL.',
 force_area_pressure:'1 / 0,02 = 50. Kui rõhk jääb samaks, mõjub 50 korda suuremale pinnale 50 korda suurem jõud.',
 pressure_area_relation:'Kitsas saabas koormab väiksemat pinda. Rõhk on seal suurem ning saabas vajub sügavamale.',
 hydrostatic_difference:'Sama põhjapindala korral kahekordistub nii veehulk, samba raskus kui ka sellest tulenev lisarõhk.',
 bulk_flow_direction:'Kui rõhud võrdsustuvad, kaob rõhuerinevusest tulenev voolu põhjus.',
 partial_pressure_diffusion:'Võrdle kaht hapniku osarõhu väärtust. Hapnik difundeerub läbi läbilaskva pinna suurema osarõhu poolt väiksema poole.',
 power_from_energy_time:'12 / 6 = 2 J pakis. Üks pakk sekundis tähendab võimsust 2 W.',
 energy_power_units:'Igas sekundis kandub üle 1 J, kolme sekundiga kokku 3 J. Võimsus püsib 1 W.',
 mechanical_work:'Kahe meetri peale tuleb kaks 5 J osa, kokku 10 J.',
 power_from_work_time:'Nelja sekundiga tehakse 4 × 3 = 12 J tööd. Tagasi arvutades saad 12 J / 4 s = 3 W.',
 efficiency:'Kolm kasti kümnest on 3/10 ehk 30%.',
 energy_vs_power_transfer:'Sama töö poole ajaga tähendab kaks korda suuremat keskmist võimsust.',
 charge_current:'Kokku läheb läbi 3 × 2 = 6 C. Jaga 6 C kolme sekundiga, et saada 2 A.',
 energy_per_charge:'6 J / 2 C = 3 J/C. Sama suur pinge on 3 V.',
 ohms_law:'12 voldi sisse mahub kolm neljavoldist osa. Voolutugevus on 3 A.',
 voltage_current_scaling:'Sama takistus R taandub. Voolutugevuste suhe on võrdne pingete suhtega.',
 ionic_current_transfer:'Jah, positiivne ioon kannab laengut. Laengu suunatud liikumine on elektrivool.',
 photon_nm_to_metre:'Jaga miljardiga ehk arvuga 10⁹. Näiteks 1 nm = 10⁻⁹ m.',
 orbital_probability_model:'Sama ettevalmistuse korral on elektroni tihedamast piirkonnast tõenäolisem leida kui sama suurest hõredast piirkonnast.',
 photon_energy_from_frequency:'Korruta. Sekund taandub, sest J · s × 1/s = J.',
 photon_energy_from_wavelength:'Sekundis mööduvate lainete arv annab sageduse. Vaakumis f = c/λ.',
 photon_wavelength_energy_ratio:'Samal levimiskiirusel väheneb sagedus kaks korda. Koos sellega väheneb ka ühe footoni energia kaks korda.',
 atomic_transition_frequency:'Jaga energia Plancki konstandiga h. Alles jääb sagedus f ühikuga 1/s.',
 part_of_whole:'Üks neljast võrdsest sektorist katab veerandi tervikust ehk 25%.',
 percentage_of_quantity:'Võta nii palju sajandikke, kui protsendiarv näitab. Näiteks 12% jaoks korruta ühe protsendi jagu 12-ga.',
 percentage_points:'Kahe väärtuse vahe annab protsendipunktid. Näiteks 50% ja 45% vahe on 5 protsendipunkti.',
 conditional_denominator:'Ringi sees olevate inimeste koguarv läheb nimetajasse. Lugejasse läheb neist tingimusele vastavate inimeste arv.',
 direct_proportion:'Ühe eseme hind on 12 / 6 = 2 eurot. Korruta esemete arv kahe euroga.',
 inverse_proportion:'Teine tegur peab vähenema poole võrra. Näiteks 3 × 4 ja 6 × 2 annavad mõlemad 12.',
 area_scaling:'Kui muu jääb samaks, siis kahe võrdse ava kaudu läheb kokku kaks korda nii palju kui ühe kaudu.',
 thickness_scaling:'Kui paksus on nimetajas, siis poole väiksem paksus annab kaks korda suurema jagatise.',
 combined_scaling:'Näiteks kui pindala kolmekordistub ja paksus kahekordistub, on kogutegur 3/2 ehk 1,5.',
 inverse_rate_time:'Kumbki kraan täidab poole ämbrist kolme minutiga. Koos kulub neil 3 minutit.',
 substitution_speed:'20 m / 5 s = 4 m/s. Ühe sekundiga läbid 4 meetrit.',
 rearrange_product:'3 × 4 = 12. Kui jagaja on teada, korruta jagatis selle jagajaga.',
 rearrange_time:'10 J / (2 J/s) = 5 s. Viis kahe džauli suurust osa annavad kokku 10 J.',
 substitution_concentration:'Kaks pudelit kokku annavad 1 L lahust ja 4 g ainet. Kontsentratsioon on 4 g/L.',
 transfer_time_units:'Millimeetrid taanduvad. mm / (mm/s) annab sekundid.',
 transfer_density_mass:'Iga milliliiter lisab 2 g. Kolm milliliitrit annavad kokku 6 g.',
 equally_likely_outcomes:'Võrdsete võimaluste korral jaga sobivate valikute arv kõigi võimalike valikute arvuga.',
 conditional_group:'Nimetajas on ainult valikusse jäänud inimesed. Sama piirang kehtib ka lugeja jaoks.',
 independent_events:'Väike ruut on pool poolest. 1/2 × 1/2 = 1/4.',
 inheritance_outcomes:'Näiteks Aa ja Aa korral saad AA, Aa, aA ja aa. Keskmised kaks annavad sama genotüübi.',
 dependent_events:'Kui esimene sobiv valik jääb kõrvale, vähenevad nii sobivate kui ka kõigi võimalike valikute arv ühe võrra.',
 joint_vs_conditional:'Rühma sees valides jaga rühma suurusega. Kogu valimist kaht nõuet korraga täitvat juhtu otsides jaga kogu valimi suurusega.',
 rectangle_perimeter_area:'Ääre pikkuse saad kõiki külgi liites. Pindala saad ridade arvu ja ühes reas olevate ühikruutude arvu korrutades.',
 quadrilateral_missing_angle:'Kaks kolmnurka annavad 2 × 180° = 360°. Lahuta sellest teadaolevad nurgad.',
 rectangle_area_supported:'Kahes reas on kummaski kolm ruutu. Kokku on neid kuus ja pindala on 6 cm².',
 parallelogram_perpendicular_height:'Kõrgus on paralleelsete aluste vaheline ristkaugus. See ei muutu, kui nihutad kolmnurka mööda alust.',
 pythagorean_diagonal_transfer:'Diagonaal on täisnurga vastas ja seega hüpotenuus. Selle ruut võrdub külgede ruutude summaga.',
 regular_polygon_angle_transfer:'Korrapärase n-nurga igas tipus pöörad 360° / n. Sisenurgaks jääb 180° − 360° / n.'
 };
 function solution(t,i){return solutions[t?.questions?.[i]?.skill]||'';}
 function get(t,i,choice){
  const q=t?.questions?.[i];
  if(!q||!Number.isInteger(i)||!Number.isInteger(choice)||choice===q.answer||choice<0||choice>=q.options.length)return '';
  return rows[t.id]?.[i]?.[choice-(choice>q.answer?1:0)]||'';
 }
 function bridge(t,i){return bridges[t?.questions?.[i]?.skill]||'';}
 return {why:get,bridge,solution};
});
