'use strict';
// Original exercises. Stable IDs belong to one revision of an item, including its answer format.
// The last four prompts in each unit are reserved for mixed practice.
(function(root){
 const sources={
   chemistry:'https://sisu.ut.ee/arst-sisseastumiseksam/keemia-sisseastumiseksam/',
   physics:'https://sisu.ut.ee/arst-sisseastumiseksam/fuusika-sisseastumiseksam/',
   italy:'https://www.unict.it/sites/default/files/ds_altri_documenti/decreto_ministeriale_n._1005_allegato_a.pdf'
 };
 const n=(ask,value,unit,why,extra={})=>({ask,value,unit,why,...extra});
 const c=(ask,choices,value,why,extra={})=>({ask,choices:choices.map(x=>x[0]),reasons:choices.map(x=>x[1]),value,why,...extra});
 const paper=(ask,model,points)=>({ask,model,points});
 const line=(axis,points)=>({axis,points});
 const en={lang:'en'};
 const units=[
 {
  id:'moles',subject:'chemistry',name:'Massist massini',tag:'Moolsuhe',hint:'Mida näitavad kordajad?',terms:'ainehulk · amount of substance / saagis · yield',
  idea:'Võrrandi kordajad võrdlevad moolide arvu. Kui lähteaine on antud grammides, leia esmalt selle aine moolide arv. Teisenda saaduse moolid grammideks alles lõpus.',
  steps:[
   n('Kui palju on 12 g magneesiumi, kui ühe mooli mass on 24 g?',0.5,'mol','12 g on pool 24 grammist. Ainehulk on 12 g ÷ 24 g/mol = 0,5 mol.'),
   c('2 Mg + O₂ → 2 MgO. How much oxygen gas is needed for 3 mol of magnesium?',[
    ['3 mol','See oleks suhe 1 : 1. Ühe O₂ molekuli kaks hapnikuaatomit seovad kaks Mg aatomit.'],
    ['6 mol','Tegur 2 viib hapnikult magneesiumile. Praegu liigud vastassuunas.'],
    ['1.5 mol','Jaga Mg moolide arv kahega.'],
    ['1 mol','Üks mool O₂ kulub kahele moolile Mg. Kolmele kulub rohkem.'],
    ['0.75 mol','O₂ indeks 2 on juba valemis. Ära jaga selle tõttu teist korda.']
   ],2,'Võrrandis vastab 2 moolile Mg 1 mool O₂. 3 mol Mg korral kulub 3 ÷ 2 = 1,5 mol O₂.',en),
   n('Samal reaktsioonil tekib 0,20 mol MgO. Mitu grammi see on, kui M(MgO) = 40 g/mol?',8,'g','Korruta moolide arv ühe mooli massiga. 0,20 × 40 = 8 g.',{
    worked:['2 Mg + O₂ → 2 MgO. Hapnikku on külluses. Lähtume 12 grammist Mg.','12 ÷ 24 = 0,50 mol Mg.','Suhe Mg : MgO on 2 : 2. Tekib 0,50 mol MgO.','0,50 × 40 = 20 g MgO. Lisamass tuleb hapnikust.']}),
   n('4 Al + 3 O₂ → 2 Al₂O₃. Hapnikku on ülehulgas. Mitu grammi Al₂O₃ tekib 10,8 g alumiiniumist? M(Al) = 27 g/mol ja M(Al₂O₃) = 102 g/mol.',20.4,'g','10,8 ÷ 27 = 0,40 mol Al. Kordajad annavad 0,40 × 2/4 = 0,20 mol Al₂O₃. Mass on 0,20 × 102 = 20,4 g.'),
   n('2 H₂ + O₂ → 2 H₂O. Segus on 0,60 mol H₂ ja 0,20 mol O₂. Mitu mooli vett saab kõige rohkem tekkida?',0.4,'mol','Võrdle mõlemat piiri. H₂ lubaks 0,60 mol vett, aga O₂ ainult 0,20 × 2 = 0,40 mol. Hapnik saab esimesena otsa.'),
   paper('CaCO₃ → CaO + CO₂. Lähteaine mass on 25,0 g, saagis 80%. Leia CO₂ ruumala normaaltingimustel. M(CaCO₃) = 100 g/mol, Vₘ = 22,4 dm³/mol.','25,0 ÷ 100 = 0,250 mol CaCO₃. Suhe on 1 : 1. Teoreetiliselt tekiks 0,250 × 22,4 = 5,60 dm³ CO₂. Tegelik ruumala on 0,80 × 5,60 = 4,48 dm³.',['Arvutasid lähteaine moolide arvu.','Kasutasid õiget moolsuhet ja molaarruumala väärtust.','Arvestasid saagist ja lisasid ühiku.'])
  ],
  reserve:[
   n('N₂ + 3 H₂ → 2 NH₃. How many grams of ammonia can form from 6 g of H₂ with nitrogen in excess? M(H₂) = 2 g/mol and M(NH₃) = 17 g/mol.',34,'g','Vesinikku on 3 mol. Kolmele moolile H₂ vastab 2 mol NH₃. 2 × 17 = 34 g.',en),
   n('2 CO + O₂ → 2 CO₂. Kui palju CO₂ tekib kõige rohkem, kui võtta 0,8 mol CO ja 0,3 mol O₂?',0.6,'mol','CO lubaks 0,8 mol ja O₂ lubab 0,6 mol saadust. O₂ saab enne otsa.'),
   n('2 H₂ + O₂ → 2 H₂O. Mitu grammi O₂ kulub 9 g vee saamiseks? M(H₂O) = 18 g/mol ja M(O₂) = 32 g/mol.',8,'g','9 g vett on 0,5 mol. Hapnikku kulub poole vähem moole ehk 0,25 mol. 0,25 × 32 = 8 g.'),
   n('CaO + CO₂ → CaCO₃. CaO mass on 28 g ja CO₂ on ülehulgas. Saadusest läheb kaduma 12%. Mitu grammi saadust jääb alles? M(CaO) = 56 g/mol ja M(CaCO₃) = 100 g/mol.',44,'g','0,5 mol CaO annab 0,5 mol ehk 50 g CaCO₃. Alles jääb 88% ehk 44 g.')
  ]
 },
 {
  id:'redox',subject:'chemistry',name:'Elektronide teekond',tag:'Redoksreaktsioonid',hint:'Kes loovutab elektrone?',terms:'oksüdatsiooniaste · oxidation number / redutseerija · reducing agent',
  idea:'Kui aatom loovutab elektrone, siis tema oksüdatsiooniaste tõuseb. Elektronide vastuvõtjal see langeb. Kordajad peavad tasakaalustama nii aatomite arvu kui ka elektronide ülekande.',
  steps:[
   n('Mis on väävli oksüdatsiooniaste H₂SO₄ molekulis? Vesinikul on see +1 ja hapnikul −2.',6,'','Neutraalse molekuli summa on 0. Kahe vesiniku ja nelja hapniku summa on −6. Väävlil peab olema +6.'),
   c('Zn + 2 AgNO₃ → Zn(NO₃)₂ + 2 Ag. Which element is oxidised?',[
    ['Silver','Ag⁺ muutub neutraalseks. Elektroni saamine on redutseerumine.'],
    ['Nitrogen','Nitraatiooni koostis ei muutu. Lämmastik on mõlemal pool +5.'],
    ['Oxygen','Hapniku oksüdatsiooniaste on mõlemal pool −2.'],
    ['Zinc','Zn muutub neutraalsest aatomist iooniks Zn²⁺.'],
    ['No element','Võrdle enne ja pärast just metalle. Zn ja Ag oksüdatsiooniastmed muutuvad.']
   ],3,'Zn loovutab kaks elektroni. Kaks Ag⁺ iooni võtavad kumbki vastu ühe elektroni.',en),
   n('Al + HCl → AlCl₃ + H₂. Kahe Al aatomi kohta läheb üle kuus elektroni. Mitu H₂ molekuli tekib?',3,'','Iga H₂ tekkeks kulub kaks elektroni. 2 Al + 6 HCl → 2 AlCl₃ + 3 H₂.',{
    worked:['Fe₂O₃ + CO → Fe + CO₂','Kaks Fe aatomit muutuvad +3 pealt 0-ni. Kokku võtavad nad 6 elektroni.','C muutub +2 pealt +4-ni ja loovutab 2 elektroni. Vaja on kolme CO molekuli.','Fe₂O₃ + 3 CO → 2 Fe + 3 CO₂. Kummalgi pool on 2 Fe, 3 C ja 6 O aatomit.']}),
   n('Tasakaalusta väikseimate täisarvudega. Al + CuCl₂ → AlCl₃ + Cu. Sisesta neli kordajat samas järjekorras, ka ühed.',[2,3,2,3],'','Al loovutab 3, Cu²⁺ võtab vastu 2 elektroni. Vähim ühine arv on 6. 2 Al + 3 CuCl₂ → 2 AlCl₃ + 3 Cu.'),
   c('Millises reaktsioonis muutub vähemalt ühe elemendi oksüdatsiooniaste?',[
    ['HCl + NaOH → NaCl + H₂O','H jääb +1 ja O jääb −2. Neutralisatsioonis ei pea elektronid üle minema.'],
    ['2 Mg + O₂ → 2 MgO','Mg muutub 0 pealt +2-ni ja hapnik 0 pealt −2-ni.'],
    ['AgNO₃ + NaCl → AgCl + NaNO₃','Sadenemine võib toimuda oksüdatsiooniastmete muutuseta. Hõbe jääb +1.']
   ],1,'Võrdle sama elementi mõlemal pool võrrandit. Uus aine üksi ei tõesta redoksreaktsiooni.'),
   paper('Lõpeta ja tasakaalusta Al + CuSO₄ → … . Alumiinium on vasest aktiivsem. Nimeta oksüdeerija ja redutseerija.','2 Al + 3 CuSO₄ → Al₂(SO₄)₃ + 3 Cu. Al loovutab elektrone ja on redutseerija. Cu²⁺ võtab elektrone vastu ja on oksüdeerija.',['Kirjutasid mõlemad saadused.','Tasakaalustasid aatomid ja elektronid.','Nimetasid mõlemad osalised koos põhjendusega.'])
  ],
  reserve:[
   n('Balance using the smallest whole numbers. Al + Fe₂O₃ → Al₂O₃ + Fe. Enter all four coefficients, including ones.',[2,1,1,2],'','Kahe Al aatomi loovutatud kuus elektroni võtavad vastu kaks Fe³⁺ iooni. Kontrolli ka kolme hapnikuaatomit.',en),
   n('Mis on lämmastiku oksüdatsiooniaste ioonis NO₃⁻?',5,'','Kolm O aatomit annavad −6. Summa peab olema −1, seega N on +5.'),
   n('Mitu elektroni loovutavad kokku kaks Al aatomit, kui tekivad Al³⁺ ioonid?',6,'','Iga Al loovutab 3 elektroni, kokku 2 × 3.'),
   n('Tasakaalusta väikseimate täisarvudega. Fe₂O₃ + H₂ → Fe + H₂O. Sisesta kõik neli kordajat.',[1,3,2,3],'','Kolm O aatomit vajavad kolme H₂O molekuli. Nende jaoks kulub 3 H₂ ning tekib 2 Fe.')
  ]
 },
 {
  id:'organic',subject:'chemistry',name:'Mida näitab struktuur?',tag:'Orgaaniline keemia',hint:'Sama molekulivalem, erinevad omadused',terms:'funktsionaalrühm · functional group / vesinikside · hydrogen bond',
  idea:'Otsi esmalt karbonüülrühma C=O. Kui selle süsiniku küljes on H ja teisel pool süsinik, on ühend aldehüüd. Kaks süsiniknaabrit annavad ketooni, rühm –COOH karboksüülhappe ja –COO– süsinikrühmade vahel estri.',
  steps:[
   n('Mitu süsinikuaatomit on ühendis CH₃–CH₂–C(=O)–CH₃?',4,'','Ka kaksiksidemega hapniku küljes olev C läheb arvesse. Süsinike arv on 1 + 1 + 1 + 1.'),
   c('Which compound is a ketone?',[
    ['CH₃CH₂CHO','Lõpurühmas –CHO on karbonüülsüsiniku küljes H. See on aldehüüd.'],
    ['CH₃COOH','Rühm –COOH kuulub siin karboksüülhappele.'],
    ['CH₃CH₂OH','See on alkohol. Hapnikul pole siin kaksiksidet süsinikuga.'],
    ['CH₃COOCH₃','Karbonüülrühma kõrval on O–CH₃. See on ester.'],
    ['CH₃COCH₃','Mõlemal pool karbonüülrühma on süsinik.']
   ],4,'Kirjuta keskmine CO lahti kujul C(=O) ja vaata selle süsiniku kaht ülejäänud sidet.',en),
   n('Kirjuta butaan-1-ooli lühendatud struktuurivalem. Kirjuta kõik neli süsinikurühma järjest.',['CH3CH2CH2CH2OH','HOCH2CH2CH2CH3'],'','Neli süsinikku ühes ahelas ja –OH esimesel süsinikul annavad CH₃CH₂CH₂CH₂OH.',{
    formula:true,worked:['Propaan-1-ool. Prop- näitab kolme süsinikuga ahelat.','Lõpp -ool viitab alkoholile. Esimese süsiniku juures on –OH.','CH₃–CH₂–CH₂–OH. O–H side võimaldab molekulidel omavahel vesiniksidemeid luua.']}),
   n('Kirjuta butanaali (nelja süsinikuga küllastunud hargnemata aldehüüdi) lühendatud struktuurivalem. Näita kõik süsinikud eraldi ja kasuta rühma CHO.',['CH3CH2CH2CHO','OHCCH2CH2CH3'],'','Butanaali lõpus on –CHO. Selle rühma süsinik on üks neljast. Valem on CH₃CH₂CH₂CHO.',{formula:true}),
   c('Etanool CH₃CH₂OH ja dimetüüleeter CH₃OCH₃ on sama molekulivalemiga. Kumb moodustab puhtas aines molekulide vahel vesiniksidemeid?',[
     ['Mõlemad','Hapniku olemasolust üksi ei piisa. Kust tuleb sobiv O–H side?'],
     ['Ainult dimetüüleeter','Eetri hapnik saab vesiniksidet vastu võtta, kuid molekulil pole O–H sidet.'],
     ['Ainult etanool','Etanoolis on olemas nii O–H kui ka hapniku vaba elektronipaar.']
   ],2,'Eeter saab moodustada vesiniksideme veega. Siin küsiti seost sama aine molekulide vahel.'),
   paper('Tee paberile kahe aine tabel. Kirjuta propaanhappe ja metüületanaadi struktuurivalem, aineklass ja kas nende molekulid moodustavad puhtas aines omavahel vesiniksidemeid.','CH₃CH₂COOH on karboksüülhape, jah. CH₃COOCH₃ on ester, ei. Mõlemal on sama molekulivalem C₃H₆O₂, aga ainult esimesel on O–H side.',['Näitasid, kuidas aatomid on seotud.','Eristasid hapet ja estrit.','Põhjendasid vesiniksidet sidemete järgi.'])
  ],
  reserve:[
   c('Which functional class does CH₃CH₂COOCH₂CH₃ belong to?',[
    ['An alcohol','Vaba –OH rühm puudub.'],['An aldehyde','Otsi –CHO rühma ahela lõpus.'],['A ketone','Karbonüülsüsinik on siin seotud hapnikuga ka üksiksideme abil.'],['An ester','Rühm –COO– ühendab kaht süsinikku sisaldavat rühma.'],['A carboxylic acid','Rühmas –COO– on H asemel etüülrühm.']
   ],3,'Kirjuta CH₃CH₂–C(=O)–O–CH₂CH₃. Rühm –COO– on estrile iseloomulik.',en),
   n('Kirjuta propanaali (kolme süsinikuga küllastunud aldehüüdi) lühendatud struktuurivalem rühmaga CHO.',['CH3CH2CHO','OHCCH2CH3'],'','Propanaal sisaldab kolme süsinikku, millest üks on –CHO rühmas.',{formula:true}),
   n('Kirjuta kahe süsinikuga küllastunud monokarboksüülhappe lühendatud struktuurivalem rühmaga COOH.',['CH3COOH','HOOCCH3'],'','Etaanhappes kuulub üks süsinik rühma –COOH ja teine on rühmas –CH₃.',{formula:true}),
   c('Millises puhtas aines saab ühe molekuli O–H rühm teise molekuliga vesiniksideme moodustada?',[
    ['CH₃CH(OH)CH₃','Rühm –OH on seotud keskmise süsinikuga.'],['CH₃CH₂OCH₃','Hapnik paikneb kahe C vahel ja puudub O–H side.'],['CH₃CH₂CHO','Siin on vesinik seotud süsinikuga.']
   ],0,'Leia hapnikuga otse seotud vesinik. Selline rühm esineb siin ainult propaan-2-oolis.')
  ]
 },
 {
  id:'motion',subject:'physics',name:'Loe liikumise graafikut',tag:'Liikumine',hint:'Kõrgus, tõus või pindala?',terms:'nihe · displacement / teepikkus · distance / tõus · slope',
  idea:'Vaata vasakpoolse telje tähist. Asukoha x graafiku tõus annab kiiruse. Kiiruse v graafiku tõus annab kiirenduse ja märgiga pindala ajateljeni annab nihke.',
  steps:[
   n('Asukoht muutub ühtlaselt. Leia kiirus.',2,'m/s','Asukoha muutus on 10 − 2 = 8 m. Aega kulub 4 s. Tõus on 8 ÷ 4 = 2 m/s.',{figure:line('x',[[0,2],[4,10]])}),
   c('What is the object doing between 4 s and 8 s?',[
    ['Moving back towards the start','Siis peaks asukoha väärtus vähenema.'],
    ['Moving at a steady nonzero speed','Horisontaalne joon kiiruse graafikul võiks seda näidata. Siin on teljel asukoht.'],
    ['Remaining at rest','Asukoht jääb neljaks sekundiks samaks.'],
    ['Slowing down gradually','Ühtlaselt väheneva positiivse kiiruse korral muutuks tõus järjest väiksemaks.'],
    ['Moving along a flat road','Graafik kujutab asukohta aja jooksul. Tee kuju siin ei näidata.']
   ],2,'Mõlema ajahetke asukoht on 8 m. Ka vahepeal asukoht ei muutu, seega on kiirus null.',{...en,figure:line('x',[[0,0],[4,8],[8,8]])}),
   n('Leia nihe kogu 8 sekundi jooksul. Esimese ristküliku pindala on 30 m. Lisa kolmnurga pindala.',55,'m','Kolmnurga alus on 8 − 3 = 5 s ja kõrgus 10 m/s. Nihe on 30 + ½ × 5 × 10 = 55 m.',{
    figure:line('v',[[0,10],[3,10],[8,0]]),worked:['Kiirus kasvab 4 s jooksul ühtlaselt nullist 12 m/s-ni ja püsib siis 6 s muutumatu.','Kolmnurga pindala annab esimese nihke. ½ × 4 × 12 = 24 m.','Ristküliku pindala annab teise nihke. 6 × 12 = 72 m. Kokku 96 m.']}),
   n('Leia nihe 0 kuni 6 sekundini. Arvesta ka ajateljest allapoole jäävat osa.',0,'m','Esimese kolmnurga märgiga pindala on +6 m ja teise oma −6 m. Lõppasukoht võrdub algasendiga.',{figure:line('v',[[0,4],[3,0],[6,-4]])}),
   n('Kui pikk oli sama liikumise kogu teepikkus 6 sekundiga?',12,'m','Edasi liiguti 6 m ja tagasi 6 m. Teepikkus liidab mõlema lõigu pikkused sõltumata suunast.',{figure:line('v',[[0,4],[3,0],[6,-4]])}),
   paper('Kirjelda liikumist graafiku igal lõigul. Leia kiirendus viimasel lõigul ja kogu nihe.','Kahe sekundiga kiireneb keha paigalseisust kiiruseni 6 m/s. Järgmised 3 s liigub ühtlaselt ja viimase 2 s jooksul aeglustub peatumiseni. Kiirendus lõpus on −3 m/s². Nihe on 6 + 18 + 6 = 30 m.',['Eristasid kõiki kolme liikumisviisi.','Kasutasid kiirenduse õiget märki.','Liitsid kolm pindala ja lisasid ühiku.'])
  ],
  reserve:[
   n('What is the acceleration between 2 s and 6 s?',-3,'m/s²','Kiirus muutub 10 pealt −2-ni. Muutus −12 m/s võtab 4 s. Kiirendus on −3 m/s².',{...en,figure:line('v',[[0,10],[2,10],[6,-2]])}),
   n('Leia nihe esimese 5 sekundi jooksul.',20,'m','Kiirus on algul 2 m/s. Esimese 2 s jooksul on nihe (2 + 6) ÷ 2 × 2 = 8 m. Järgmise 3 s jooksul (6 + 2) ÷ 2 × 3 = 12 m. Kokku 20 m.',{figure:line('v',[[0,2],[2,6],[5,2]])}),
   n('Millisel ajahetkel jõuab keha alguspunkti tagasi?',6,'s','Alguses on x = 2 m. Sama asukoht saavutatakse uuesti ajahetkel t = 6 s.',{figure:line('x',[[0,2],[2,8],[4,8],[6,2]])}),
   n('Leia keha kiirus vahemikus 2 kuni 5 sekundit.',-2,'m/s','Asukoht muutub 8 meetrilt 2 meetrini kolme sekundiga. (2 − 8) ÷ 3 = −2 m/s.',{figure:line('x',[[0,8],[2,8],[5,2]])})
  ]
 },
 {
  id:'forces',subject:'physics',name:'Kui jõud tasakaalustuvad',tag:'Jõud ja kiirendus',hint:'Milline jõud muudab kiirust?',terms:'resultantjõud · net force / takistusjõud · resistance',
  idea:'Vali positiivne suund ja arvesta vastassuunalist jõudu miinusmärgiga. Kiiruse muutuse määrab kõigi jõudude summa. Kiirus võib olla nullist erinev ka siis, kui jõud tasakaalustuvad.',
  steps:[
   n('Auto kiirus on 72 km/h. Mitu meetrit läbib ta ühe sekundiga, kui kiirus ei muutu?',20,'m','Ühes tunnis on 3600 s. 72 000 m ÷ 3600 s = 20 m/s. Ühe sekundiga läbib auto 20 m.'),
   c('A car travels in a straight line at a steady 20 m/s on level ground. The driving force is 900 N. What is the magnitude of the total resistance?',[
    ['Greater than 900 N','Ülekaalus oleks vastassuunaline jõud ja auto aeglustuks.'],
    ['Exactly 900 N','Kiirusvektor ei muutu. Jõud tasakaalustuvad.'],
    ['Between 0 and 900 N','Sel juhul oleks resultantjõud ettepoole ja kiirus kasvaks.'],
    ['Zero newtons','Takistuseta paneks veojõud auto kiiremini liikuma.'],
    ['It depends on the mass','Kiirendus on null. Massi korrutamine nulliga annab alati nulli.']
   ],1,'Sama kiirus ja suund tähendavad, et kiirendus on null. Seega on jõud võrdse suurusega ja vastassuunalised.',en),
   n('Kelgu mass on 60 kg. Leia kiirenduse suurus. Joonisel on mõlemad horisontaalsed jõud.',1,'m/s²','Jõudude vahe on 150 − 90 = 60 N. Kiirendus on 60 ÷ 60 = 1 m/s².',{
    figure:{arrows:[90,150]},worked:['Auto mass on 1200 kg ja kiirendus 1,5 m/s². Takistusjõud on 400 N.','Sellise kiirenduse jaoks on vaja resultantjõudu. 1200 × 1,5 = 1800 N.','Veojõud peab ületama takistust 1800 N võrra. 1800 + 400 = 2200 N.']}),
   n('900 kg auto pidurdab 4,0 sekundiga kiiruselt 20 m/s paigalseisuni. Leia keskmine resultantjõud koos märgiga. Liikumise algsuund on positiivne.',-4500,'N','Keskmine kiirendus on (0 − 20) ÷ 4 = −5 m/s². Keskmine resultantjõud on 900 × (−5) = −4500 N. See on suunatud liikumisele vastu.'),
   n('5 kg kast seisab laual. Nöör tõmbab kasti üles jõuga 20 N. Kui suur on laua toereaktsioon? Võta g = 10 m/s².',30,'N','Raskusjõud on 50 N alla. Üles mõjuvad nii nöör kui ka laud. Laud peab lisama veel 50 − 20 = 30 N.'),
   paper('Auto mass on 1000 kg ja kiirendus 1,2 m/s² edasi. Veojõud on 2000 N. Joonista horisontaalsed jõud ja leia takistusjõu suurus.','Veojõu nool ette, takistusjõu nool taha. 2000 N − F = 1000 kg × 1,2 m/s². F = 800 N.',['Joonistasid nooled vastassuundades.','Leidsid esmalt resultantjõu.','Andsid takistusjõu suuruse njuutonites.'])
  ],
  reserve:[
   n('A lift carries a 70 kg passenger and accelerates upwards at 2 m/s². Use g = 10 m/s². How hard does the floor push up on the passenger?',840,'N','Põrand peab lisaks 700 N raskusjõu tasakaalustamisele andma 70 × 2 = 140 N üles. Kokku 840 N.',en),
   n('Paadi mass koos sõitjaga on 200 kg. Leia kiirendus koos märgiga. Paremale on positiivne suund. Joonisel on kõik horisontaalsed jõud.',-0.5,'m/s²','Resultantjõud on 180 − 280 = −100 N. Kiirendus on −100 ÷ 200 = −0,5 m/s².',{figure:{arrows:[280,180]}}),
   n('Langevarjur massiga 80 kg laskub sirgjooneliselt püsiva kiirusega. Kui suur on õhutakistus? Võta g = 10 m/s².',800,'N','Püsiva kiiruse korral tasakaalustab üles suunatud õhutakistus raskusjõudu 80 × 10 = 800 N.'),
   n('Käru mass on 15 kg. Selle kiirus suureneb ühtlaselt 2 m/s pealt 8 m/s-ni 3 sekundiga. Takistusjõud on 12 N. Leia veojõu suurus.',42,'N','Kiirendus on (8 − 2) ÷ 3 = 2 m/s². Resultantjõud on 30 N. Veojõud peab lisaks ületama 12 N takistuse.')
  ]
 }
 ];
 const motion=units.find(x=>x.id==='motion');
 motion.steps[5].figure=line('v',[[0,0],[2,6],[5,6],[7,0]]);
 const stages=['Alustuseks','Proovi ise','Näide ja sinu samm','Uus olukord','Mis muutus?','Paberil'];
 const questions={};
 for(const u of units){
  [...u.steps,...u.reserve].forEach((q,i)=>{
    const mixed=i>=u.steps.length;
    q.id=u.id+'-v1-'+(mixed?'mix'+(i-u.steps.length):'step'+i);
    q.unitId=u.id;q.subject=u.subject;q.mixed=mixed;
    q.review={version:1,scope:'original',skill:u.id,level:mixed?'mixed':stages[i],language:q.lang||'et',source:sources[u.subject],status:'internal',calculator:'optional'};
    questions[q.id]=q;
  });
 }
 const api={units,questions,sources,stages};
 if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.ScienceBank=api;
})(globalThis);
