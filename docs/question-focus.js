'use strict';
// Optional reflection beside an existing explanation. Never loaded into timed
// papers. No event handlers, grading, writes or inference about the learner.
(function (root) {
  const tips = new Map();
  function tip(ids, wording, reasoning, calculation) {
    for (const id of ids.split(' ')) tips.set(id, [wording, reasoning, calculation]);
  }

  // Distinguish a known group from a joint event, even within the same topic.
  tip('xlinked-basic xlinked-retry xlinked-focused-0 xlinked-focused-4 xlinked-focused-5 xlinked-among-sons-probe xlinked-among-sons-check xlinked-among-sons-later',
    'Millised sõnad näitavad, et arvestad juba ainult poegi?',
    'Millise X-kromosoomi saab poeg emalt? Vaata just selle ema mõlemat X-i.',
    'Kui alustad ainult poegadest, kas pead poisi sünni tõenäosusega veel kord korrutama?');
  tip('xlinked-application xlinked-focused-1 xlinked-focused-6',
    'Keda arvestad, kui küsimuses on „next child“?',
    'Millised kaks tingimust peavad korraga kehtima?',
    'Kas lugesid sobivaid juhte kõigi laste või ainult poegade hulgas?');
  tip('xlinked-nov06-transfer',
    'Mille poolest erinevad „among sons“ ja „next child“?',
    'Millise X-i saab selle ema poeg?',
    'Kirjuta mõlema küsimuse jaoks eraldi nimetaja.');
  tip('division-focused-0 division-focused-2 division-focused-3 division-focused-5 division-nov06-probe division-nov06-transfer bio-chromosome-count-after-1 bio-chromosome-count-later-1',
    'Millises jagunemise etapis ja mitme raku kohta küsitakse arvu?',
    'Kas õdekromatiidid on veel koos või juba eraldunud?',
    'Loenda kromosoomid ühes rakus. Kontrolli eraldi, mitu rakku on tekkinud.');
  tip('nephron-filtration-v1-0 nephron-filtration-v1-1 nephron-filtration-v1-3 nephron-filtration-v1-4 nephron-filtration-v1-6',
    'Kust aine teekond algab ja kuhu see jõuab?',
    'Joonista nool vere ja neerutorukese vahele. Milline protsess sobib selle suuna ja asukohaga?');
  tip('nephron-filtration-v1-5',
    'Kas küsitakse filtreeritud või lõpuks organismist väljunud kogust?',
    'Milline liikumine lisab ainet torukesse ja milline viib seda tagasi verre?',
    'Pane igale kogusele enne liitmist või lahutamist sobiv märk.');
  tip('cell-cycle-control-v1-0 cell-cycle-control-v1-2 cell-cycle-control-v1-4 cell-cycle-control-v1-6 cell-cycle-control-nov17-challenge-1 cell-cycle-control-nov17-challenge-2 cell-cycle-control-nov17-support cell-cycle-control-nov17-application',
    'Mis on juba juhtunud ja mis peaks toimuma järgmisena?',
    'Mida kontrollpunkt jälgib? Milline viga võiks edasi kanduda, kui rakk jätkaks kohe?');
  tip('atp-proton-flow-probe atp-proton-flow-check atp-proton-flow-later respiration-coupling-v1-1 respiration-coupling-v1-2 respiration-coupling-v1-6 respiration-coupling-nov17-challenge-1 respiration-coupling-nov17-challenge-2 respiration-coupling-nov17-support respiration-coupling-nov17-application',
    'Milline tingimus on olemas ja milline on muutunud?',
    'Jälgi ühe prootoni teed. Kas on olemas nii gradient kui ka võimalus liikuda läbi töötava ATP süntaasi?');

  // Keys for ordinary quantitative questions are the submitted item's skill.
  // An older check can differ from its first question.
  tip('mass_ratio_transfer',
    'Millise aine mass on antud? Millise aine massi pead leidma?',
    'Kas võrrandi kordajad võrdlevad grammide või moolide arvu?',
    'Kontrolli teekonda g → mol → mol → g. Kummagi aine jaoks kasuta tema enda molaarmassi.');
  tip('coefficient_ratio respiration_ratio i12-chem-moles-ratios-immediate i12-chem-moles-ratios-later',
    'Leia aine, mille kogus on antud, ja aine, mille kogust otsid.',
    'Millised kaks kordajat neile ainetele võrrandis vastavad?',
    'Kontrolli murdu. Üles läheb otsitava ja alla antud aine kordaja.');
  tip('mass_to_moles',
    'Kas otsid massi grammides või ainehulka moolides?',
    'Kui palju kaalub üks mool seda ainet? Kas sinu proovis on rohkem või vähem kui üks mool?',
    'Kontrolli ühikuid. Kui jagad grammid ühikuga g/mol, mis jääb järele?');
  tip('formula_atom_count',
    'Milliseid osakesi pead moolides loendama?',
    'Kas alustad massist või on molekulide ainehulk juba teada?',
    'Kontrolli ühikut ja seda, mitut otsitavat osakest üks molekul sisaldab.');
  tip('molarity_from_amount amount_with_unit_conversion i12-chem-molarity-immediate i12-chem-molarity-later',
    'Kas sihiks on mol või mol/L?',
    'Kuidas on seotud lahustunud aine hulk, lahuse ruumala ja kontsentratsioon?',
    'Kas kasutasid ruumala liitrites? Kas lõpptulemuse ühik sobib küsimusega?');
  tip('stock_volume_transfer dilution_final_volume dilution_amount_conservation',
    'Erista algse lahuse ruumala, lisatud vee kogus ja lõppmaht. Milline on küsimuses antud?',
    'Mis jääb lahjendamisel samaks ja mis muutub?',
    'Vii mõlemad ruumalad samasse ühikusse. Kas lahjema lahuse kontsentratsioon on väiksem?');
  tip('particle_counts_charge cation_electrons anion_and_neutrons biological_ion_charge isotope_label_transfer isotope_identity i12-chem-atomic-structure-immediate i12-chem-atomic-structure-later',
    'Milliste osakeste kohta täpselt küsitakse?',
    'Erista aatomnumbrit, massiarvu ja laengut. Mida saad igaühest teada?',
    'Kontrolli eraldi tuuma koostist ja elektronide arvu.');
  tip('ionic_lattice',
    'Millise laenguga osakesed asuvad kristallvõres kõrvuti?',
    'Kuidas mõjutab laengute märk nendevahelise jõu suunda?');
  tip('polar_covalent_sharing',
    'Leia sõna, mis viitab elektronipaari jagamisele.',
    'Kas mõlemad aatomid tõmbavad sama elektronipaari võrdselt enda poole?');
  tip('i12-chem-acid-base-immediate i12-chem-acid-base-later',
    'Kummas suunas reaktsiooni loed? Millise osakese rolli küsitakse?',
    'Vaata vesinikuaatomite arvu ja laengut enne ja pärast reaktsiooni. Kuhu liikus prooton?');
  tip('shape_and_polarity dipole_cancellation_transfer i12-chem-polarity-immediate i12-chem-polarity-later',
    'Kas hinnata tuleb üht sidet või tervet molekuli?',
    'Joonista sidemete dipoolid nooltena. Kas nende suunad ja pikkused lubavad neil üksteist tasakaalustada?');
  tip('within_between_molecules intermolecular_transfer',
    'Kas kirjeldatakse üht molekuli või seost kahe molekuli vahel?',
    'Millised aatomid jäävad kokku, kui molekulid üksteisest eemalduvad?');
  tip('hydrostatic_difference',
    'Kas otsid rõhu muutust või kogurõhku?',
    'Milline on sügavuste vahe? Mis juhtub rõhuga sügavamale liikudes?',
    'Kontrolli, kas sinu ühikud annavad kokku paskalid.');
  tip('mechanical_work',
    'Millise jõu tööd küsitakse ja kuhu keha liigub?',
    'Kas kogu jõud mõjub liikumise suunas?',
    'Kas ühikud annavad kokku N × m ehk J?');
  tip('efficiency',
    'Mis on kogu sisendenergia ja milline osa sellest teeb kasulikku tööd?',
    'Kumb neist tähistab 100 protsenti?',
    'Kontrolli, kas kasutegur jääb 0% ja 100% vahele.');
  tip('ionic_current_transfer',
    'Millised osakesed liiguvad ja mis on nende laeng?',
    'Miks on laetud osakeste suunatud liikumine elektrivool?');
  tip('orbital_probability_model',
    'Kas kirjeldatakse asukoha tõenäosust või kindlat trajektoori?',
    'Mida lubab orbitaal elektroni asukoha kohta öelda?');
  tip('atomic_transition_frequency',
    'Kas otsid kiiratud footoni sagedust või energiat?',
    'Kuidas on seotud tasemete energiavahe ja ühe kiiratud footoni energia?',
    'Kontrolli kümne astmeid ja seda, kas vastuse ühik on Hz.');
  tip('i12-physics-waves-immediate i12-physics-waves-later',
    'Millises keskkonnas laine levib?',
    'Mis muutub sageduse kasvades, kui levimiskiirus on sama?',
    'Kas lainepikkuse ja sageduse korrutis annab levimiskiiruse?');
  tip('i12-physics-refraction-immediate i12-physics-refraction-later',
    'Joonista pinnanormaal. Milliselt poolt valgus tuleb?',
    'Kuidas muutub nurk normaali suhtes kiire üleminekul aeglasemasse keskkonda?');
  tip('area_conversion',
    'Mis ühikutes on külgede pikkused ja millises ühikus küsitakse pindala?',
    'Mitu pikkust tuleb enne korrutamist teisendada?',
    'Kontrolli, kas lõppühik on mm².');
  tip('cubic_volume_conversion',
    'Mis ühikus on ruumala antud ja millises ühikus seda küsitakse?',
    'Kui palju milliliitreid mahub ühe sentimeetri pikkuse servaga kuupi?');
  tip('volume_prefix micro_to_milli current_prefix energy_prefix photon_nm_to_metre',
    'Kirjuta lähteühik ja küsitud ühik kõrvuti.',
    'Kas muutub mõõdetav suurus või ainult selle väljendusviis?',
    'Kas väiksema ühikuga peaks arv suurenema või vähenema?');
  tip('force_area_pressure pressure_area_relation',
    'Kas küsitakse rõhu väärtust või kahe rõhu võrdlust?',
    'Kui sama jõud jaotub suuremale pinnale, mis saab rõhust?',
    'Kontrolli, kumba pidi jagad. Üks paskal on üks njuuton ruutmeetri kohta.');
  tip('bulk_flow_direction partial_pressure_diffusion',
    'Kas jälgid õhu liikumist tervikuna või ühe gaasi difusiooni?',
    'Vali vastavalt kogurõhk või osarõhk. Kummal pool on see suurem?');
  tip('power_from_energy_time power_from_work_time energy_power_units energy_vs_power_transfer',
    'Kas otsid energia hulka või seda, kui kiiresti energia üle kandub?',
    'Kuidas muutub keskmine võimsus, kui sama töö võtab kauem aega?',
    'Kontrolli ühikut. Üks vatt tähendab üht džauli sekundis.');
  tip('charge_current energy_per_charge',
    'Kas küsitakse voolutugevust või pinget?',
    'Erista ajaühikus liikuvat laengut ja laenguühiku kohta üle kantud energiat.',
    'Kumb ühik sobib vastusega, C/s või J/C?');
  tip('ohms_law voltage_current_scaling',
    'Millised suurused on teada ja millist otsid?',
    'Mis juhtub voolutugevusega, kui takistus jääb samaks ja pinge kasvab?',
    'Kontrolli oma vastust seosega U = I × R.');
  tip('photon_energy_from_frequency photon_energy_from_wavelength photon_wavelength_energy_ratio i12-physics-photon-energy-immediate i12-physics-photon-energy-later',
    'Kas küsimus puudutab ühe footoni energiat või valguse intensiivsust?',
    'Kuidas muutub ühe footoni energia sageduse kasvades? Aga lainepikkuse kasvades?');
  tip('i12-physics-net-force-immediate i12-physics-net-force-later',
    'Millised jõud on juba arvesse võetud?',
    'Erista üht rakendatud jõudu ja resultantjõudu.',
    'Kas sinu tulemus sobib seosega F = m × a, kui F on resultantjõud?');
  tip('i12-physics-specific-heat-immediate i12-physics-specific-heat-later',
    'Kas otsid temperatuurimuutust või võrdled erisoojusi?',
    'Millised suurused jäävad soojenemisel samaks?',
    'Kontrolli tulemust seosega Q = mcΔT.');

  // SAT and video practice use the same authored IDs and practice facets.
  tip('bio-monohybrid-probability-after-1',
    'Millisest järglasest käib küsimus?',
    'Mida tähendab sõltumatus siis, kui varasemad järglased olid kõik sama värvi?');
  tip('bio-monohybrid-probability-later-1',
    'Mida sa kummagi lapse kohta juba tead?',
    'Millised genotüübid jäävad alles, kui arvestad ainult neid, kellel tunnus puudub?',
    'Leia tõenäosus esmalt ühe lapse ja siis mõlema jaoks.');
  tip('bio-nephron-cotransport-after-1 bio-nephron-cotransport-later-1',
    'Mis muutus naatriumi kontsentratsioonide vahes?',
    'Millest saab kaastransportija energia aine viimiseks vastu selle gradienti?');
  tip('bio-membrane-transport-after-1 bio-membrane-transport-later-1',
    'Kummal pool membraani on lahustunud aine kontsentratsioon suurem?',
    'Kuhu liigub aine summaarselt, kui kandjavalgul pole täiendavat energiaallikat?');
  tip('bio-gas-diffusion-after-1 bio-gas-diffusion-later-1',
    'Mis kahe olukorra võrdluses muutub ja mis jääb samaks?',
    'Milline muutus kiirendab difusiooni ja milline aeglustab seda?');
  tip('sat-quantitative-evidence-immediate',
    'Milline sõna nõuab võrdlust kõigi rühmadega?',
    'Millist tulemust peaksid võrdlema mõlema ülejäänud tulemusega?');
  tip('sat-quantitative-evidence-later absolute_change_comparison',
    'Kas väide käib muutuse suuruse või lõppväärtuse kohta?',
    'Millised arvud kuuluvad samale rühmale?',
    'Leia iga rühma muutus algsetes ühikutes ja võrdle siis muutusi.');
  tip('percentage_change_comparison compare_rates_not_counts',
    'Kas peaksid võrdlema arve või osakaale?',
    'Mis moodustab igas rühmas terviku ehk 100%?',
    'Kirjuta iga rühma jaoks eraldi murd. Kas igal murrul on õige nimetaja?');
  tip('compare_treatment_advantage',
    'Kas otsid suurimat tulemust või suurimat eelist kontrollrühma ees?',
    'Võrdle katse- ja kontrollrühma esmalt samades tingimustes.',
    'Leia kummaski olukorras vahe protsendipunktides. Kumb vahe on suurem?');
  tip('sat-inferences-immediate inference_date_limit',
    'Mida kuupäev otseselt tõendab?',
    'Kas kõige varasem teadaolev viide tõendab ka täpset algusaega?');
  tip('sat-inferences-later inference_from_controlled_comparison',
    'Mis oli kahes rühmas sama ja milline tingimus erines?',
    'Millist järeldust toetab just see võrdlus? Milline väide läheks tõenditest kaugemale?');
  tip('inference_measurement_limit',
    'Mis muutus kahe mõõtmise vahel?',
    'Kas uus aparaat võis tuvastada midagi, mis oli juba varem olemas?');
  tip('inference_revision_priorities',
    'Mis jäi eri versioonides samaks ja mis muutus?',
    'Milline märkus tekstis aitab seda erinevust selgitada?');
  tip('sat-linear-equation-immediate sat-linear-equation-later fractional_equation_both_sides distribution_negative_multiplier fractional_equation_distribution fractional_equation_cross_products',
    'Millise tundmatu väärtust otsid? Millised liikmed kuuluvad kokku?',
    'Mida pead tegema võrrandi mõlemal poolel, et võrdsus säiliks?',
    'Asenda tundmatu oma vastusega algses võrrandis. Kas mõlemad pooled on võrdsed?');
  tip('sat-linear-model-immediate sat-linear-model-later intercept_in_context linear_model_from_two_points slope_as_change',
    'Mida kumbki muutuja mõõdab?',
    'Erista algväärtust ja muutust ühe ühiku kohta.',
    'Kontrolli algväärtust, kui sisend on 0, ja muutust, kui sisend kasvab ühe võrra.');
  tip('compare_linear_models',
    'Kas otsid võrdset hinda või aega, mil hinnad võrdsustuvad?',
    'Mida tähendab kahe avaldise võrdsus?',
    'Kontrolli leitud ajaga mõlemat hinda.');
  tip('sat-area-volume-immediate sat-area-volume-later rectangular_prism_volume composite_area_triangle_cutout cylinder_height_from_volume volume_scale_factor',
    'Kas otsid pikkust, pindala, ruumala või nende suhet?',
    'Joonista kujund ja märgi ainult küsitud osa.',
    'Kontrolli ühikut. Pikkusel on üks mõõde, pindalal kaks ja ruumalal kolm. Samade ühikute jagamisel ühikud taanduvad.');
  tip('sat-mean-median-immediate sat-mean-median-later mean_and_even_median adding_outlier_changes_position frequency_table_center',
    'Mitu väärtust on kokku, kui arvestad ka kordusi?',
    'Millal vajad summat ja millal järjestatud rea keskkohta?',
    'Paarisarvu väärtuste korral leia mediaani jaoks mõlemad keskmised arvud.');
  tip('recover_value_from_mean',
    'Kas küsitakse keskmist või üht puuduvat tulemust?',
    'Kuidas saad keskmise järgi teada kogusumma?',
    'Lisa leitud arv teistele ja arvuta keskmine uuesti.');
  tip('sat-transitions-immediate sat-transitions-later example_relationship concession_relationship addition_relationship summary_relationship',
    'Loe laused läbi ilma siduva sõnata. Mis on teise lause ülesanne?',
    'Sõnasta seos esmalt eesti keeles. Milline ingliskeelne väljend annab edasi sama mõtte?');
  tip('sat-sentence-boundaries-immediate sat-sentence-boundaries-later independent_clauses_coordinator complete_clause_colon semicolon_conjunctive_adverb introductory_dependent_clause',
    'Kus algab ja lõpeb iga osalause?',
    'Milline osa saab olla iseseisev lause? Kuidas mõjutab sidesõna kirjavahemärgi valikut?');

  function render(subject, q) {
    if (!q || typeof q.prompt !== 'string' || !q.prompt) return '';
    const quantitative = subject === 'physics' || subject === 'chemistry';
    const key = quantitative ? q.skill : subject === 'video' ? (q.practiceFacet || q.id) : subject === 'imat' ? q.id : null;
    const steps = tips.get(key);
    if (!steps) return '';
    const prompt = q.prompt.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    const labels = ['Sõnastus', 'Seos', 'Kontroll'];
    return '<details class="question-focus" lang="et"><summary>Loen küsimust uuesti</summary>' +
      '<p lang="' + (subject === 'physics' ? 'et' : 'en') + '">' + prompt + '</p>' +
      steps.map((step, i) => step ? '<p><strong>' + labels[i] + '</strong><br>' + step + '</p>' : '').join('') +
      '</details>';
  }
  root.QuestionFocus = {render};
  if (typeof module === 'object' && module.exports) module.exports = root.QuestionFocus;
})(typeof window !== 'undefined' ? window : globalThis);
