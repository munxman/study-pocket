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
    version: 4,
    checkedAt: '2026-12-23',
    intakeYear: 2027,
    sources: {
      italy: {title: 'Milano ülikool · International Medical School', year: '2026/2027', checkedAt: '2026-12-22', url: 'https://apps.unimi.it/files/bandi/call-2027-1-medicine-and-surgery---international-medical-school-%28classe-lm-41-r%29.pdf?31-AUG-26='},
      tartu: {title: 'TÜ: eestikeelne arstiteadus', year: '2027', checkedAt: '2026-12-23', url: 'https://ut.ee/et/oppekavad/arstiteadus'},
      academic: {title: 'TÜ: akadeemiline test ja SAT', year: '2027', checkedAt: '2026-12-22', url: 'https://ut.ee/et/akadeemiline-test'},
      school: {title: 'Riigi Teataja: 2026/2027 riigieksamid', year: '2026/2027', checkedAt: '2026-12-22', url: 'https://www.riigiteataja.ee/public-api/api/v1/akt/122052026003/blob-html'},
      english: {title: 'Harno: inglise keele riigieksami asendamine', year: '2026/2027 · kehtiv üldkord', checkedAt: '2026-12-22', url: 'https://harno.ee/rahvusvahelised-keeleeksamid'},
      bluebook: {title: 'College Board: ametlik Bluebooki proovitest', year: 'praegune digitaalse SAT-i harjutus', checkedAt: '2026-12-22', url: 'https://satsuite.collegeboard.org/practice/practice-tests/bluebook'},
      satFormat: {title: 'College Board: digitaalse SAT-i ülesehitus', year: 'kehtiv formaat', checkedAt: '2026-12-22', url: 'https://satsuite.collegeboard.org/sat/whats-on-the-test/structure'},
      satDates: {title: 'College Board: SAT-i kuupäevad ja tähtajad', year: '2026/2027', checkedAt: '2026-12-22', url: 'https://satsuite.collegeboard.org/sat/dates-deadlines'},
      satScores: {title: 'College Board · SAT-i tulemuste avaldamine', year: '2027', checkedAt: '2026-12-23', url: 'https://satsuite.collegeboard.org/sat/scores/sat-score-release-dates'},
      sanRaffaele: {title: 'San Raffaele · International MD, EL-i vastuvõtt', year: '2027/2028', checkedAt: '2026-12-22', url: 'https://www.unisr.it/attachments/Call-for-Admission-International-MD-Program-AY-2027-2028-EU---ENG/26a5d91c-8469-4e24-b484-59ecd028e4e4/2e55ddd6-1aa8-45d4-b3c9-eda12712fda3.pdf'},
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
      {id: 'school-certificate', title: 'Anna koolile teada oma keeleeksami valik', label: '20. jaanuar 2027', date: '2027-01-20', year: '2026/2027', status: 'confirmed', kind: 'deadline', sourceId: 'english', note: 'Teavita kooli valikust ja/või esita olemasolev tunnistus. Varem tehtud eksami tunnistusega asendamisel peab see kehtima vähemalt 31. augustini 2027.'},
      {id: 'harno-certificate', title: 'Kool saadab tunnistuse Harnole', label: '1. veebruar 2027', date: '2027-02-01', year: '2026/2027', status: 'confirmed', kind: 'school-deadline', sourceId: 'english', note: 'See on kooli tähtaeg olemasoleva rahvusvahelise tunnistusega asendamise korral. Teistel keeleeksami asendamise võimalustel on oma korraldus.'},
      {id: 'sat-spring', title: '6. märtsi SAT-i tavaregistreerimise lõpp', label: '19. veebruar 2027', date: '2027-02-19', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'satDates', homeLabel: '6. märtsi SAT · tavaregistreerimise lõpp', note: 'Kui kaalud ka San Raffaele vastuvõtutesti, sobita ajad enne registreerimist. Selle 20. veebruari ja 6. märtsi vooru registreerimine lõpeb 12. veebruaril kell 12 Itaalia aja järgi. Teine voor kattub SAT-i päevaga.', extraSourceId: 'sanRaffaele'},
      {id: 'academic-register', title: 'TÜ kevadisele akadeemilisele testile registreerimine SAIS-is', label: '1.–10. märts 2027', date: '2027-03-10', startsOn: '2027-03-01', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', extraSourceId: 'satScores', homeLabel: 'TÜ test 3. või 17. aprillil · registreerimine SAIS-is', note: 'Kui soovid teha mõlemad testid, vali SAIS-is 3. või 17. aprill juba sellel ajal. Märtsi SAT-i tulemus avaldatakse hiljem, 19. märtsil.'},
      {id: 'academic-april-a', title: 'TÜ akadeemiline test', label: '3. aprill 2027', date: '2027-04-03', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', note: 'Esimene võimalik kevadine testipäev. Aastas saab testi teha ühe korra.'},
      {id: 'estonian-exam', title: 'Eesti keele riigieksam', label: '12. aprill 2027', date: '2027-04-12', year: '2027', status: 'confirmed', kind: 'exam', sourceId: 'school', note: 'Eestikeelne kirjalik riigieksam. Koolis tehtav töö jääb ettevalmistuse oluliseks osaks.'},
      {id: 'academic-april-b', title: 'TÜ akadeemiline test', label: '17. aprill 2027', date: '2027-04-17', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', note: 'Teine võimalik kevadine testipäev. Kui tegid testi 3. aprillil, läheb arvesse see tulemus.'},
      {id: 'maths-exam', title: 'Matemaatika riigieksam', label: '19. mai 2027', date: '2027-05-19', year: '2027', status: 'confirmed', kind: 'exam', sourceId: 'school', note: 'Matemaatika toetab ka IMAT-i ning füüsika ja keemia arvutusi.'},
      {id: 'academic-june', title: 'TÜ avaldus ja SAT-i tulemuse laekumine', label: '14.–28. juuni 2027', date: '2027-06-28', startsOn: '2027-06-14', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', note: 'Kui kasutad SAT-i, peab ametlik tulemus olema TÜ-s 28. juuniks. Kui jätsid kevadise akadeemilise testi vahele, saad arstiteadusse kandideerides registreeruda juuli testile.'},
      {id: 'academic-july', title: 'TÜ akadeemiline test arstiteadusse kandideerijatele', label: '2. juuli 2027', date: '2027-07-02', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'academic', note: 'See võimalus on neile, kes pole sel aastal kevadist testi teinud.'},
      {id: 'tartu-science', title: 'TÜ füüsika ja keemia sisseastumiseksam', label: '5. juuli 2027', date: '2027-07-05', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'tartu', note: 'Tartus, eesti keeles. Kahe osa peale kokku on aega 120 minutit. Võta kaasa kalkulaator ja pastapliiats.'},
      {id: 'tartu-interview', title: 'TÜ arstiteaduse sisseastumisintervjuu', label: '8. või 9. juuli 2027', date: '2027-07-09', startsOn: '2027-07-08', year: '2027', status: 'confirmed', kind: 'option', sourceId: 'tartu', note: 'Eestikeelne intervjuu Tartus. Kutse korral kontrolli oma täpset aega.'},
      {id: 'imat-exam', title: 'IMAT 2027', label: 'Kuupäev veel teadmata', date: null, year: '2027', status: 'awaiting', kind: 'exam', sourceId: 'italy', note: 'Praegu kasutame 2026. aasta ainekava. Ametlik 2027. aasta kuupäev, registreerimisaeg ja tingimused tuleb avaldamisel uuesti kontrollida.'}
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
        'Vaata ka TÜ akadeemilise testi näidisülesandeid. Need aitavad võrrelda teistsugust arutlustesti, kuid ei anna ametlikku tulemust.',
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
        {date: '2027-03-06', resultLabel: '19. märts 2027', label: '6. märts 2027', registration: '2027-02-19', registrationLabel: '19. veebruar 2027'},
        {date: '2027-05-01', resultLabel: '14. mai 2027', label: '1. mai 2027', registration: '2027-04-16', registrationLabel: '16. aprill 2027'},
        {date: '2027-06-05', resultLabel: '21. juuni 2027', label: '5. juuni 2027', registration: '2027-05-21', registrationLabel: '21. mai 2027'}
      ],
      datesNote: 'Kontrolli enne registreerimist keskuse vabu kohti. Tavaregistreerimine lõpeb kell 23.59 USA idaranniku aja järgi. Juuni tulemus avaldatakse 21. juunil ja see ei pruugi 28. juuniks TÜ-sse jõuda.',
      bookingNote: 'Registreerimine ja tasud aruta kodus läbi. Äpp ei registreeri ega maksa.'
    },
    diagnostic: {
      title: 'Akadeemiline test või SAT?',
      text: 'Proovi TÜ näidisülesannet ning võrdle seda ametliku Bluebooki proovi ülesandega. Kui teed mõlemad eksamid, arvestab TÜ paremat tulemust.',
      sourceIds: ['academic', 'bluebook']
    }
  };
});
