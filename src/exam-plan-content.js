(function (root, factory) {
  'use strict';
  var content = factory();
  if (typeof module === 'object' && module.exports) module.exports = content;
  if (root) root.ExamPlanContent = content;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // A source-backed planning snapshot, not a learner assessment or admission promise.
  // Coverage describes the pack containing this page; it is not completed study.
  return {
    version: 6,
    checkedAt: '2026-12-29',
    intakeYear: 2027,
    sources: {
      italy: {title: 'Milano ülikool · International Medical School', year: '2026/2027', checkedAt: '2026-12-22', url: 'https://apps.unimi.it/files/bandi/call-2027-1-medicine-and-surgery---international-medical-school-%28classe-lm-41-r%29.pdf?31-AUG-26='},
      tartu: {title: 'TÜ: eestikeelne arstiteadus', year: '2027', checkedAt: '2026-12-23', url: 'https://ut.ee/et/oppekavad/arstiteadus'},
      admissions: {title: 'TÜ · eestikeelse õppe vastuvõtt', year: '2027', checkedAt: '2026-12-29', url: 'https://ut.ee/et/sisu/sisseastumine-bakalaureuseoppesse'},
      academic: {title: 'TÜ: akadeemiline test ja SAT', year: '2027', checkedAt: '2026-12-29', url: 'https://ut.ee/et/akadeemiline-test'},
      school: {title: 'Riigi Teataja: 2026/2027 riigieksamid', year: '2026/2027', checkedAt: '2026-12-22', url: 'https://www.riigiteataja.ee/public-api/api/v1/akt/122052026003/blob-html'},
      english: {title: 'Harno: inglise keele riigieksami asendamine', year: '2026/2027 · kehtiv üldkord', checkedAt: '2026-12-29', url: 'https://harno.ee/rahvusvahelised-keeleeksamid'},
      bluebook: {title: 'College Board: ametlik Bluebooki proovitest', year: 'praegune digitaalse SAT-i harjutus', checkedAt: '2026-12-22', url: 'https://satsuite.collegeboard.org/practice/practice-tests/bluebook'},
      satFormat: {title: 'College Board: digitaalse SAT-i ülesehitus', year: 'kehtiv formaat', checkedAt: '2026-12-22', url: 'https://satsuite.collegeboard.org/sat/whats-on-the-test/structure'},
      satDates: {title: 'College Board: SAT-i kuupäevad ja tähtajad', year: '2026/2027', checkedAt: '2026-12-29', url: 'https://satsuite.collegeboard.org/sat/dates-deadlines'},
      satScores: {title: 'College Board · SAT-i tulemuste avaldamine', year: '2027', checkedAt: '2026-12-29', url: 'https://satsuite.collegeboard.org/scores/score-release-dates'},
      sanRaffaele: {title: 'San Raffaele · International MD, EL-i vastuvõtt', year: '2027/2028', checkedAt: '2026-12-29', url: 'https://www.unisr.it/attachments/Call-for-Admission-International-MD-Program-AY-2027-2028-EU---ENG/26a5d91c-8469-4e24-b484-59ecd028e4e4/2e55ddd6-1aa8-45d4-b3c9-eda12712fda3.pdf'},
      stateRegistration: {title: 'Harno · riigieksamitele registreerumine', year: '2026/2027', checkedAt: '2026-12-29', url: 'https://harno.ee/riigieksamid'},
      satArrangements: {title: 'College Board · eritingimuste taotlemine', year: '2026/2027', checkedAt: '2026-12-29', url: 'https://accommodations.collegeboard.org/request-accommodations/dates-deadlines'},
      uniSrPortal: {title: 'San Raffaele · ELi vastuvõtt ja koolidokumentide hindamine', year: '2027/2028', checkedAt: '2026-12-29', url: 'https://www.unisr.it/en/servizi/ammissioni/international-medical-doctor-program'},
      humanitas: {title: 'Humanitas · ELi vastuvõtt, punkt 4.1', year: '2027/2028', checkedAt: '2026-12-29', url: 'https://www.hunimed.eu/wp-content/uploads/2026/11/2027_MED-MEDTEC-EU_ENG.pdf#page=8'},
      humanitasOffer: {title: 'Humanitas · ELi vastuvõtt, punktid 9–10 ja 14', year: '2027/2028', checkedAt: '2026-12-29', url: 'https://www.hunimed.eu/wp-content/uploads/2026/11/2027_MED-MEDTEC-EU_ENG.pdf#page=23'},
      milanIntake: {title: 'Milano · International Medical School', year: 'viimati avaldatud vastuvõtt', checkedAt: '2026-12-29', url: 'https://ims.cdl.unimi.it/en/enrolment'},
      paviaIntake: {title: 'Pavia · Harvey', year: 'viimati avaldatud vastuvõtt', checkedAt: '2026-12-29', url: 'https://medicineandsurgeryharvey.cdl.unipv.it/en/enroll/admission-test'},
      academicSample: {title: 'TÜ: akadeemilise testi näidisülesanded', year: 'TÜ näidis', checkedAt: '2026-11-09', url: 'https://ut.ee/sites/default/files/2023-02/Akadeemilise%20testi%20n%C3%A4idis%C3%BClesanded.pdf'}
    },
    focus: [
      'Harjuta keemiat ja füüsikat. SAT-i matemaatikas proovi esmalt ise lahendus leida. Inglise keeles otsi tekstist tõendit. Pikemaks prooviks sobib Bluebook.',
      'Hoia bioloogiat igal nädalal töös. Keemias ja füüsikas proovi pärast näidet teistsugust ülesannet ilma abita.',
      'Lugedes küsi endalt, mida täpselt otsid ja milline sõna, arv või ühik seda muudab. Võid alati jätkata, peatuda või ainet vahetada.'
    ],
    italy: {
      title: 'Esimene siht: meditsiin Itaalias',
      intro: 'Milano 2026. aasta IMAT-is oli 60 küsimusest 38 bioloogia ja keemia kohta. SAT-i lugemisharjutuse järel proovi sama võtet ingliskeelses teadusküsimuses.',
      applicableYear: 2026,
      status: 'previous-year',
      questions: 60,
      minutes: 100,
      maximum: 90,
      scoring: {correct: 1.5, wrong: -0.4, blank: 0},
      sections: [
        {name: 'Bioloogia', questions: 23}, {name: 'Keemia', questions: 15},
        {name: 'Füüsika ja matemaatika', questions: 13}, {name: 'Loogika', questions: 5},
        {name: 'Lugemine ja üldteadmised', questions: 4}
      ],
      note: 'See on 2026. aasta formaat. 2027. aasta tingimused ja kuupäev vajavad veel kinnitamist. Lühike bioloogiaproov ei näita kogu IMAT-i tulemust.',
      sourceId: 'italy'
    },
    tartu: {
      title: 'Tartu esimene valik · eestikeelne arstiteadus',
      applicableYear: 2027,
      status: 'confirmed',
      components: [
        {id: 'estonian', title: 'Eesti keele riigieksam', weight: 30, minimum: null},
        {id: 'academic', title: 'Akadeemiline test või arvestatav SAT', weight: 20, minimum: 51},
        {id: 'science', title: 'Füüsika ja keemia kokku', weight: 30, minimum: 51, parts: [{title: 'Füüsika', maximum: 50}, {title: 'Keemia', maximum: 50}]},
        {id: 'interview', title: 'Eestikeelne intervjuu', weight: 20, minimum: 51}
      ],
      eligibilityMinimum: 66,
      note: 'Akadeemilise testi või selle asemel arvestatud SAT-i eest on vaja vähemalt 51 punkti, et pääseda füüsika ja keemia eksamile. Füüsika ja keemia annavad kumbki kuni 50 punkti. Intervjuule pääsemiseks on vaja nende summaks vähemalt 51 punkti. Intervjuul on samuti vaja vähemalt 51 punkti. Vähemalt 66 konkursipunkti lubab konkureerida, kuid sissepääsu määrab paremusjärjestus.',
      sourceId: 'tartu'
    },
    dates: [
      {id: 'sat-arrangements', title: 'SAT-i eritingimuste taotlus', label: '15. jaanuar 2027', date: '2027-01-15', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'satArrangements',
        note: 'Ainult eritingimuste taotlemisel. 6. märtsi SAT-i jaoks peavad taotlus ja vajalikud dokumendid olema selleks päevaks College Boardi jõudnud.'},
      {id: 'school-certificate', title: 'Riigieksamid ja IELTS-i tunnistus', label: '20. jaanuar 2027', date: '2027-01-20', year: '2026/2027', status: 'confirmed', kind: 'deadline', sourceId: 'english', extraSourceId: 'stateRegistration',
        homeLabel: 'EIS ja IELTS', application: 'Registreeru EIS-is riigieksamitele. Inglise keele eksami asendamiseks vii tunnistus kooli.',
        note: 'Registreeru EIS-is eesti keele ja matemaatika riigieksamile ning teata valikutest koolile. Inglise keele eksami asendamiseks esita koolile IELTS-i tunnistus. See peab kehtima vähemalt 31. augustini 2027.'},
      {id: 'harno-certificate', title: 'Kool saadab tunnistuse Harnole', label: '1. veebruar 2027', date: '2027-02-01', year: '2026/2027', status: 'confirmed', kind: 'school-deadline', sourceId: 'english',
        note: 'Kool edastab Harnole tunnistuse ja selle lisade kinnitatud koopiad. Sul pole vaja neid uuesti saata.'},
      {id: 'unisr-register', title: 'San Raffaele · ELi kandidaatide registreerimine', label: '12. veebruar 2027 kell 13.00 Eesti aja järgi', date: '2027-02-12', closesAt: '2027-02-12T13:00:00+02:00', year: '2027/2028', status: 'confirmed', kind: 'option', family: true, sourceId: 'uniSrPortal',
        homeLabel: 'San Raffaele · eelhindamine vajalik', application: 'Eesti koolist kandideerides registreeru UniSR-i portaalis vähemalt viis päeva varem. Testile saad registreeruda pärast dokumentide hindamist.',
        prepareBy: '2027-02-05', prepareLabel: 'San Raffaele dokumendid', preparation: 'Soovitus · alusta koolidokumentidega 5. veebruariks, et jääks aega nende hindamiseks.',
        note: 'Kui õpid Eesti koolis, registreeru UniSR-i portaalis vähemalt viis päeva enne tähtaega. Testile saad registreeruda alles siis, kui ülikool on koolidokumendid läbi vaadanud.'},
      {id: 'sat-spring', title: '6. märtsi SAT-i tavaregistreerimise lõpp', label: '19. veebruar 2027', date: '2027-02-19', year: '2027', status: 'confirmed', kind: 'option', family: true, sourceId: 'satDates', homeLabel: '6. märtsi SAT · tavaregistreerimise lõpp',
        application: 'Kontrolli testikeskuses kohti. Samal päeval on ka San Raffaele teine voor.',
        note: 'Kui kaalud ka San Raffaele testi, sobib 20. veebruari voor paremini. 6. märtsi voor kattub SAT-iga. SAT-i tavaregistreerimise tähtaeg on USA idaranniku aja järgi kell 23.59. Lisatasuga hilise registreerimise tähtaeg on 23. veebruar.', extraSourceId: 'uniSrPortal'},
      {id: 'unisr-first', title: 'San Raffaele · esimene vastuvõtutest', label: '20. veebruar 2027', date: '2027-02-20', year: '2027/2028', status: 'confirmed', kind: 'option', sourceId: 'uniSrPortal',
        note: 'Kodune veebitest. Kui oled registreerunud, kontrolli seadet ja töökohta vähemalt päev varem.'},
      {id: 'academic-register', title: 'TÜ kevadisele akadeemilisele testile registreerimine SAIS-is', label: '1.–10. märts 2027', date: '2027-03-10', startsOn: '2027-03-01', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', extraSourceId: 'satScores', homeLabel: 'TÜ test · registreerimine SAIS-is',
        application: 'Kui soovid teha TÜ testi, vali 3. või 17. aprill juba enne SAT-i tulemuste avaldamist 19. märtsil.',
        note: 'Kui soovid ka TÜ testi teha, vali SAIS-is 3. või 17. aprill juba selles vahemikus. Märtsi SAT-i tulemus avaldatakse hiljem, 19. märtsil.'},
      {id: 'sat-march', title: 'SAT ja San Raffaele teine voor', label: '6. märts 2027', date: '2027-03-06', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'satDates', extraSourceId: 'uniSrPortal',
        note: 'Need kaks testi toimuvad samal päeval. Kui oled registreerunud, vaata oma kinnituskirjast täpset aega ja juhiseid.'},
      {id: 'humanitas-register', title: 'Humanitas · mõlemad voorud', label: '11. märts 2027 kell 13.00 Eesti aja järgi', date: '2027-03-11', closesAt: '2027-03-11T13:00:00+02:00', year: '2027/2028', status: 'confirmed', kind: 'option', family: true, sourceId: 'humanitas',
        homeLabel: 'Humanitas · mõlemad voorud', application: 'Vali kummastki voorust üks aeg. Lõpeta registreerimine Politecnico di Milano portaalis ja kontrolli kinnitusi.',
        note: 'ELi kandidaat valib registreerumisel ühe aja märtsi ja ühe aprilli voorust. Hiljem saab registreeruda ainult aprilli vooru.'},
      {id: 'humanitas-first', title: 'Humanitas · esimene vastuvõtutest', label: '18. või 19. märts 2027', date: '2027-03-19', startsOn: '2027-03-18', year: '2027/2028', status: 'confirmed', kind: 'option', sourceId: 'humanitas',
        note: 'Kodune veebitest. Kui oled registreerunud, kontrolli valitud aega oma kinnituskirjast.'},
      {id: 'sat-march-results', title: 'Märtsi SAT-i tulemused', label: '19. märts 2027', date: '2027-03-19', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'satScores',
        note: 'Kui tegid SAT-i, vaata College Boardi kontol matemaatika ning lugemise ja kirjutamise tulemusi eraldi.'},
      {id: 'humanitas-second-register', title: 'Humanitas · ainult teine voor', label: '1. aprill 2027 kell 13.00 Eesti aja järgi', date: '2027-04-01', closesAt: '2027-04-01T13:00:00+03:00', year: '2027/2028', status: 'confirmed', kind: 'option', family: true, sourceId: 'humanitas',
        homeLabel: 'Humanitas · aprilli voor', after: 'humanitas-register', application: 'Hilisemal registreerimisel saab valida ainult aprilli vooru. Kontrolli ka Politecnico di Milano kinnitust.',
        note: 'ELi kandidaat saab pärast mõlema vooru registreerimise lõppu valida veel ühe aprilli testiaja.'},
      {id: 'academic-april-a', title: 'TÜ akadeemiline test', label: '3. aprill 2027', date: '2027-04-03', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', note: 'Esimene võimalik kevadine testipäev. Aastas saab testi teha ühe korra.'},
      {id: 'humanitas-second', title: 'Humanitas · teine vastuvõtutest', label: '8. või 9. aprill 2027', date: '2027-04-09', startsOn: '2027-04-08', year: '2027/2028', status: 'confirmed', kind: 'option', sourceId: 'humanitas',
        note: 'Kodune veebitest. Kui oled registreerunud, kontrolli valitud aega oma kinnituskirjast.'},
      {id: 'estonian-exam', title: 'Eesti keele riigieksam', label: '12. aprill 2027', date: '2027-04-12', year: '2027', status: 'confirmed', kind: 'exam', sourceId: 'school', note: 'Eestikeelne kirjalik riigieksam. Koolis tehtav töö jääb ettevalmistuse oluliseks osaks.'},
      {id: 'sat-may-register', title: '1. mai SAT-i tavaregistreerimise lõpp', label: '16. aprill 2027', date: '2027-04-16', year: '2027', status: 'confirmed', kind: 'option', family: true, sourceId: 'satDates', extraSourceId: 'satScores',
        homeLabel: '1. mai SAT · tavaregistreerimise lõpp', application: 'Kui soovid SAT-i teha mais, kontrolli keskuses kohti.',
        note: 'Tavaregistreerimine lõpeb kell 23.59 USA idaranniku aja järgi. Lisatasuga hilise registreerimise tähtaeg on 20. aprill. Tulemused avaldatakse 14. mail.'},
      {id: 'academic-april-b', title: 'TÜ akadeemiline test', label: '17. aprill 2027', date: '2027-04-17', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', note: 'Teine võimalik kevadine testipäev. Kui tegid testi 3. aprillil, läheb arvesse see tulemus.'},
      {id: 'humanitas-offer', title: 'Humanitas · esmase pakkumise vastuvõtmine', label: '20.–28. aprill 2027 kell 13.00 Eesti aja järgi', startsOn: '2027-04-20', date: '2027-04-28', closesAt: '2027-04-28T13:00:00+03:00', year: '2027/2028', status: 'confirmed', kind: 'option', family: true, sourceId: 'humanitasOffer',
        homeLabel: 'Humanitas · esmapakkumise kinnitus', remindFrom: '2027-04-17', application: 'Kontrolli 20. aprillil pärast kella 13 MyPORTALit. Esmapakkumise korral tuleb tähtajaks nii koht kinnitada kui ka esimene makse teha.',
        note: 'Kui soovid koha vastu võtta, vaadake kodus üle makse- ja tagastustingimused. Esimene makse koos maksudega on 5206 eurot. Hilisema pakkumise korral kehtib e-kirjas märgitud tähtaeg.'},
      {id: 'unisr-interest', title: 'San Raffaele · õpingute alustamise soovi kinnitamine', label: '20. aprill – 20. mai 2027 kell 16.00 Eesti aja järgi', startsOn: '2027-04-20', date: '2027-05-20', closesAt: '2027-05-20T16:00:00+03:00', year: '2027/2028', status: 'confirmed', kind: 'option', family: true, sourceId: 'sanRaffaele',
        homeLabel: 'San Raffaele · pingereas püsimine', remindFrom: '2027-04-17', application: 'Kui tahad pingereas püsida, kinnita veebis oma soov olenemata kohast pingereas.',
        note: 'Vaata UniSR-i juhiseid alates 19. aprillist. Kõik ELi pingereas olevad kandidaadid peavad jätkamiseks soovi kinnitama. Kinnituse puudumisel loeb ülikool sind loobunuks. Lõplik pingerida avaldatakse hiljemalt 31. mail.'},
      {id: 'maths-exam', title: 'Matemaatika riigieksam', label: '19. mai 2027', date: '2027-05-19', year: '2027', status: 'confirmed', kind: 'exam', sourceId: 'school', note: 'Matemaatika toetab ka IMAT-i ning füüsika ja keemia arvutusi.'},
      {id: 'sat-june-register', title: '5. juuni SAT-i tavaregistreerimise lõpp', label: '21. mai 2027', date: '2027-05-21', year: '2027', status: 'confirmed', kind: 'option', family: true, sourceId: 'satDates', extraSourceId: 'satScores',
        homeLabel: '5. juuni SAT · tavaregistreerimise lõpp', application: 'Juuni tulemus ei pruugi TÜ-sse õigeks ajaks jõuda. Võimalusel eelista varasemat testi.',
        note: 'Tavaregistreerimine lõpeb kell 23.59 USA idaranniku aja järgi. Lisatasuga hilise registreerimise tähtaeg on 25. mai. Tulemused avaldatakse 21. juunil. TÜ peab ametliku tulemuse saama 28. juuniks.'},
      {id: 'academic-june', title: 'TÜ avaldus ja SAT-i tulemuse laekumine', label: '14.–28. juuni 2027', date: '2027-06-28', startsOn: '2027-06-14', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'admissions', extraSourceId: 'academic',
        homeLabel: 'TÜ arstiteadus · avaldus SAIS-is', application: 'Esita avaldus SAIS-is. Kui kasutad SAT-i, telli ametlik tulemus TÜ-le aegsasti. See peab jõudma kohale 28. juuniks.',
        prepareBy: '2027-06-14', prepareLabel: 'TÜ · SAT-i tulemuse tellimine', preparation: 'Soovitus · kui kasutad SAT-i, telli ametlik tulemus hiljemalt juuni keskpaigas. TÜ andmetel võtab saatmine tavaliselt 5–10 päeva.',
        note: 'Telli tulemus College Boardist TÜ-le (kood 6424) ja teavita ülikooli e-kirjaga. Pärast SAIS-is avalduse esitamist palu e-kirjaga SAT-i arvestada. Tulemus peab TÜ-s olema 28. juuniks. Kui kevadine akadeemiline test jäi tegemata, saad avaldusega koos registreeruda juuli testile.'},
      {id: 'academic-july', title: 'TÜ akadeemiline test arstiteadusse kandideerijatele', label: '2. juuli 2027', date: '2027-07-02', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', note: 'See võimalus on neile, kes pole sel aastal kevadist testi teinud.'},
      {id: 'tartu-science', title: 'TÜ füüsika ja keemia sisseastumiseksam', label: '5. juuli 2027', date: '2027-07-05', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'tartu', note: 'Tartus, eesti keeles. Kahe osa peale kokku on aega 120 minutit. Võta kaasa kalkulaator ja pastapliiats.'},
      {id: 'tartu-interview', title: 'TÜ arstiteaduse sisseastumisintervjuu', label: '8. või 9. juuli 2027', date: '2027-07-09', startsOn: '2027-07-08', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'tartu', note: 'Eestikeelne intervjuu Tartus. Kutse korral kontrolli oma täpset aega.'},
      {id: 'tartu-offer', title: 'TÜ · õppimatuleku kinnitamine SAIS-is', label: '15. juuli 2027', date: '2027-07-15', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'admissions',
        homeLabel: 'TÜ · esmapakkumise kinnitus SAIS-is', remindFrom: '2027-07-01', application: 'Kontrolli SAIS-i hiljemalt 13. juulil. Kui saad pakkumise ja soovid õppima tulla, kinnita koht teates märgitud tähtajaks.',
        note: 'Esimene kinnitamise tähtaeg on 15. juulil. Hilisema pakkumise korral on aega kaks kalendripäeva. SAIS-is jääb jõusse ainult viimane kinnitatud õppekoht.'},
      {id: 'unisr-offer', title: 'San Raffaele · esmane vastuvõtt', label: '1.–19. juuli 2027 kell 16.00 Eesti aja järgi', startsOn: '2027-07-01', date: '2027-07-19', closesAt: '2027-07-19T16:00:00+03:00', year: '2027/2028', status: 'confirmed', kind: 'option', family: true, sourceId: 'sanRaffaele',
        homeLabel: 'San Raffaele · esmapakkumise kinnitus', remindFrom: '2027-06-15', application: 'Kui oled vastu võetud ja soovid kohta, vaadake kodus üle maksetingimused. Lõpeta registreerimine nupuga „Confirm and Close”.',
        note: 'Esmasel vastuvõtul on vaja muu hulgas kooli lõpetamise tõendit, C1-taseme tõendit ja esimest makset (7190 eurot). Kontrolli UniSR-i dokumendinõudeid ja kinnituskirjas märgitud originaalide esitamise tähtaega. Hilisema pakkumise puhul järgi oma teate tähtaega.'},
      {id: 'tartu-late', title: 'TÜ · vabanenud õppekohtade täitmise lõpp', label: '19. august 2027 kell 16.00 Eesti aja järgi', date: '2027-08-19', closesAt: '2027-08-19T16:00:00+03:00', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'admissions',
        homeLabel: 'TÜ · hilisemad pakkumised', remindFrom: '2027-07-16', homeNote: 'Kui ootad TÜ pakkumist, vaata SAIS-i. Vastamiseks on kaks kalendripäeva.',
        application: 'Hilisema pakkumise korral järgi oma teate tähtaega. Ülikool täidab vabu õppekohti 19. augustini.',
        note: 'Pärast 15. juulit vastu võetud kandidaadil on õppimatuleku kinnitamiseks kaks kalendripäeva. Kontrolli SAIS-i ja e-posti, ka rämpsposti kausta.'},
      {id: 'imat-exam', title: 'IMAT 2027', label: 'Kuupäev veel teadmata', date: null, year: '2027', status: 'awaiting', kind: 'exam', sourceId: 'milanIntake', extraSourceId: 'paviaIntake',
        application: 'IMAT-i registreerimisaeg on veel kinnitamata. Kontrolli uue vastuvõtu tingimusi Milano ja Pavia lehtedelt.',
        note: 'Praegu kasutame 2026. aasta ainekava. Ametlik 2027. aasta kuupäev, registreerimisaeg ja tingimused tuleb avaldamisel uuesti kontrollida.'}
    ],
    coverage: [
      {id: 'biology', title: 'Bioloogia · IMAT', topics: 30, scope: 'Rakud, pärilikkus ja füsioloogia valitud teemad.', gap: 'Kogu bioloogia ainekava katvus ja iseseisev rakendamine vajavad edasist kontrolli.', href: './imat.html'},
      {id: 'chemistry', title: 'Keemia', topics: 4, scope: 'Aatomi ehitus, sidemed, ainehulk ja kontsentratsioon.', gap: 'Alustav osa; edasi on vaja muu hulgas reaktsioone, tasakaalu, happeid-aluseid ja orgaanikat.', href: './quant.html?subject=chemistry'},
      {id: 'physics', title: 'Füüsika', topics: 5, scope: 'Ühikud, rõhk, energia, elekter ning aatomi ja footoni alused.', gap: 'Alustav osa; kogu kooli ja sisseastumiseksami füüsikakursus vajab laiemat ettevalmistust.', href: './quant.html?subject=physics'},
      {id: 'maths', title: 'Matemaatika', topics: 5, scope: 'Protsendid, võrdeline muutus, valemid, tõenäosus ja tasandigeomeetria alused.', gap: 'Alustav osa; funktsioonid, laiem geomeetria ja ülejäänud eksamikursus ei ole sellega kaetud.', href: './quant.html?subject=maths'}
    ],
    later: 'Loogika ja lugemine, eesti keele riigieksam ning Tartu intervjuu vajavad oma ettevalmistust. Nende täielikke kursusi see äpp praegu ei paku.',
    sat: {
      title: 'SAT kui Tartu lisavõimalus',
      intro: 'Telefonis saad teha lühiharjutusi. Ametliku proovi saad teha Bluebookis toetatud arvutis või iPadis. Proovi järel lisa soovi korral My Practice’i oskuste ülevaate pilt.',
      href: './sat.html',
      action: 'Alustan SAT-i lühiharjutust',
      steps: [
        'Proovi üht matemaatika või Reading and Writing oskust. Soovi korral vaata selgitust ja proovi sama võtet uues ülesandes.',
        'Kui TÜ akadeemilise testi näidis on uus, hoia see tervikuna ajaga proovimiseks. Varem nähtud näidis sobib harjutamiseks.',
        'Kui sul on rahulik aeg pikemaks prooviks, tee väljaspool seda äppi üks seni tegemata ametlik Bluebooki täistest. Hoia teine seni nägemata test hilisemaks võrdluseks.'
      ],
      practiceNote: 'Siinsed algupärased lühiharjutused ei anna SAT-i skaalapunkte ega ennusta sissepääsu. Video vaatamine ja kohe pärast selgitust õnnestumine ei tõenda hilisemat iseseisvat oskust.',
      format: {readingQuestions: 54, readingMinutes: 64, mathQuestions: 44, mathMinutes: 70, breakMinutes: 10, sourceId: 'satFormat'},
      formatNote: 'Kummaski osas on kaks moodulit. Teise mooduli raskus sõltub esimese tulemusest. Bluebooki ametlik täistest on eraldi. See äpp ei jäljenda SAT-i skaalat ega adaptiivset hindamist.',
      tartuRules: {
        applicableYear: 2027,
        status: 'confirmed',
        betterResultCounts: true,
        attemptsPerYear: 1,
        academicDates: ['2027-04-03', '2027-04-17', '2027-07-02'],
        acceptedSatFrom: '2026-04-03',
        acceptedSatThrough: '2027-06-05',
        officialScoreDeadline: '2027-06-28',
        note: 'TÜ arvestab 2027. aastal akadeemilise testi asemel ka SAT-i. Kui teed mõlemad, arvestab TÜ paremat tulemust. Arstiteaduses loevad ka teised sisseastumistingimused.',
        attemptsNote: 'Akadeemilist testi saad teha ühe korra aastas. Kevadised valikud on 3. ja 17. aprill. Arstiteaduse jaoks on ka 2. juuli võimalus, kui sa kevadel testi ei teinud.',
        eligibilityNote: 'TÜ arvestab 03.04.2026–05.06.2027 tehtud SAT-i. Telli ametlik tulemus College Boardist TÜ-le (kood 6424) nii, et see jõuaks kohale hiljemalt 28.06.2027. Teata tellimisest TÜ-le ja pärast SAIS-is avalduse esitamist küsi e-kirjaga tulemuse arvestamist.',
        conversions: [{sat: 1030, academic: 51}, {sat: 1330, academic: 70}, {sat: 1400, academic: 75}, {sat: 1450, academic: 80}, {sat: 1500, academic: 88}, {sat: 1530, academic: 93}],
        sourceId: 'academic'
      },
      possibleDates: [
        {date: '2027-03-06', resultLabel: '19. märts 2027', label: '6. märts 2027', registration: '2027-02-19', registrationLabel: '19. veebruar 2027', late: '2027-02-23', lateLabel: '23. veebruar 2027'},
        {date: '2027-05-01', resultLabel: '14. mai 2027', label: '1. mai 2027', registration: '2027-04-16', registrationLabel: '16. aprill 2027', late: '2027-04-20', lateLabel: '20. aprill 2027'},
        {date: '2027-06-05', resultLabel: '21. juuni 2027', label: '5. juuni 2027', registration: '2027-05-21', registrationLabel: '21. mai 2027', late: '2027-05-25', lateLabel: '25. mai 2027'}
      ],
      datesNote: 'Kontrolli enne registreerimist keskuse vabu kohti. Tähtajad lõpevad kell 23.59 USA idaranniku aja järgi. College Boardi seadet laenates registreeru ja esita laenutaotlus vähemalt 30 päeva enne testi. Juuni tulemus avaldatakse 21. juunil ja see ei pruugi 28. juuniks TÜ-sse jõuda.',
      bookingNote: 'Registreerimine ja tasud aruta kodus läbi. Äpp ei registreeri ega maksa.'
    },
    diagnostic: {
      title: 'Akadeemiline test või SAT?',
      text: 'Võrdle oma esimese ajaga tehtud TÜ näidise ning Bluebooki proovi kogemust. Kui teed mõlemad eksamid, arvestab TÜ paremat tulemust.',
      sourceIds: ['academic', 'bluebook']
    }
  };
});
