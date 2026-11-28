/**
 * Campus Commuters – Wissenschaftliche Fundierung («Warum so?» 🎓)
 * Gegliedert nach den 6 Kapiteln der schriftlichen Prüfungsarbeit (HSG 9,012 HS26)
 * inklusive Gastvortrag «Brücke oder Ersatz?» von Kai Jansen (13.11.2026).
 */

export const THEORY_CHAPTERS = Object.freeze([
  { num: 1, key: '1. Einführung & Motivation', title: 'Einführung, Purpose & verbindendes Element' },
  { num: 2, key: '2. Zielgruppe', title: 'Personas, Kritische Masse, Profile, Social Graph & Rollen' },
  { num: 3, key: '3. Kommunikationsdesign', title: 'BKI-Matrix, Modelle, Moderation, Governance & KI-Brücke' },
  { num: 4, key: '4. Informationsdesign', title: 'Informationsarten, Flüsse & Privacy by Design' },
  { num: 5, key: '5. Visuelles Design', title: 'Präsentationsschicht, Storytelling & Look-and-Feel' },
  { num: 6, key: '6. Community Management', title: 'Cold Start, Shared Media, Hooked/Fogg & Digital Nudging' }
]);

export const THEORY = Object.freeze({
  purpose: {
    id: 'purpose',
    chapterNum: 1,
    chapter: '1. Einführung & Motivation',
    title: 'Purpose, Community-Definition & verbindendes Element',
    source: 'Rheingold (1993); Muniz & O’Guinn (2001) / Herrmann et al. (2009, S. 4); Feverbee (2010); Hinchcliffe (2008); VL01 Aufbau S. 4–13 & 19',
    summary: 'Online-Communitys sind sozio-technische Systeme aus Teilnehmenden und digitalem Treffpunkt (Rheingold, 1993). Entscheidend ist das «verbindende Element» (Feverbee, 2010): Man erzeugt kein künstliches Interesse, sondern gibt einem bestehenden Bedürfnis eine Plattform («Put the needs of the community first», Hinchcliffe, 2008).',
    implementation: 'Campus Commuters nutzt die ohnehin vorhandene Pendelzeit (ca. 8 Std./Woche) statt Extra-Zeit zu verlangen. Der Claim «Aus Pendelzeit wird gemeinsame Zeit.» und der feste Dienstags-Lernzug machen das verbindende Element (gleiche Strecke, gleiche Zeit, gleiche Lücke im Campusleben) sofort erlebbar.'
  },
  maslow_needs: {
    id: 'maslow_needs',
    chapterNum: 1,
    chapter: '1. Einführung & Motivation',
    title: 'Grundbedürfnisse & soziales Leistungsversprechen',
    source: 'Maslow / John Antonios (2024); Alderfer, Max-Neef & Rosenberg (VL01 Einführung S. 13; VL02 S. 28; VL03 S. 12)',
    summary: 'Wirkungsstarke Communitys adressieren psychologische Grundbedürfnisse: Sicherheit/Struktur (klare Regeln), Zugehörigkeit/Verbindung (Austausch auf Augenhöhe) und Entwicklung/Wertschätzung. Das zentrale Leistungsversprechen verschiebt sich von reiner Funktionalität hin zu «Du gehörst zu uns».',
    implementation: 'Sicherheit durch HSG-Fokus & Netiquette, Zugehörigkeit durch gemeinsame Zugfahrten & Stammtisch, Entwicklung durch thematisches Lernen im Lernzug.'
  },
  personas_90_9_1: {
    id: 'personas_90_9_1',
    chapterNum: 2,
    chapter: '2. Zielgruppe',
    title: '3 Personas, 90-9-1 vs. 70-20-10 & Kritische Masse',
    source: 'Nielsen (2006) vs. Schneider / Vivian Pein; Rogers (2003); Clement et al. (2019); VL01 Aufbau S. 23–34; Pitchfolien S. 3 & 7',
    summary: 'Jede Community vereint drei Aktivitätstypen: Sehr aktive Creators/Hosts (1% bzw. 10%), gelegentlich aktive Contributors (9% bzw. 20%) und Lurker/Beobachter (90% bzw. 70%; bei <5’000 Mitgliedern oft 23/10/67%). Erst ab der Kritischen Masse (Tipping-Point, Rogers 2003) werden direkte und indirekte Netzwerkeffekte sowie 4 positive Rückkopplungen (Sichtbarkeit, Empfehlungen, Angebot, Skaleneffekt) selbsttragend.',
    implementation: 'Drei abgebildete Zielgruppenrollen: Mara K. (Streckenhost, sehr aktiv), Jonas S./Amira H. (Mitpendelnde, ab und zu aktiv) und Lea B. (Lurker:in mit «Nur mitfahren»). Der Kritische-Masse-Balken (Ziel: 30 Pendelnde auf der Pilotstrecke) und die Warteliste für weitere Achsen steuern den Tipping-Point gezielt.'
  },
  profile_levels: {
    id: 'profile_levels',
    chapterNum: 2,
    chapter: '2. Zielgruppe',
    title: '3 Profilebenen & doppelter Social Graph',
    source: 'VL01 Einführung S. 35; VL01 Aufbau S. 37–42',
    summary: 'Jedes Mitglied hinterlässt drei Profilebenen: (1) Persönliches Profil (freiwillige Stammdaten/Zeiten), (2) Öffentliches Profil (für andere sichtbar) und (3) System-Profil (Aktivitätsverlauf, Klicks, Teilnahme). Der Social Graph unterscheidet den wechselseitigen Freundschaftsgraph und den einseitigen Audiencegraph.',
    implementation: 'Im Tab «Profil» sind alle drei Ebenen transparent getrennt. Auf der Zugkarte und unter «Heute» können Mitglieder sich wechselseitig «Vernetzen» (Freundschaftsgraph) oder einseitig einem Streckenhost «Folgen» (Audiencegraph).'
  },
  lifecycle: {
    id: 'lifecycle',
    chapterNum: 2,
    chapter: '2. Zielgruppe',
    title: 'Rollen (informell/formal) & Membership Life Cycle',
    source: 'Preece (2000, 2006); Welser et al. (2007); Zhu, Kraut & Kittur (2012); Hinchcliffe (Membership Life Cycle); VL02 S. 12–15',
    summary: 'Rollen schaffen Orientierung und entstehen informell durch Verhalten (Begrüsser:in, Aktivist:in) oder formal durch Auftrag (Streckenhost, Moderation). Mitglieder durchlaufen den Membership Life Cycle von Peripheral (Visitor) über Inbound (Novice) und Insider (Regular) bis Veteran (Leader) und Elder.',
    implementation: 'Campus Commuters berechnet die aktuelle Life-Cycle-Stufe dynamisch aus gemeinsamen Fahrten und Antworten und ermöglicht aktiven Mitpendelnden mit einem Klick den Aufstieg zum formalen Streckenhost.'
  },
  bki_matrix: {
    id: 'bki_matrix',
    chapterNum: 3,
    chapter: '3. Kommunikationsdesign',
    title: 'BKI-Matrix, synchrone/asynchrone Kanäle, Lasswell & Watzlawick',
    source: 'Lasswell (1948); Watzlawick (5 Axiome); Schulz von Thun (4-Ohren); VL02 S. 29–41 & 66–67; Pitchfolien S. 4',
    summary: 'Die Bedürfnis-Kommunikation-Information-Matrix (BKI) übersetzt Nutzerbedürfnisse in konkrete Kanäle. Gemäss Lasswell (Who says what in which channel to whom with what effect) und Watzlawicks 2. Axiom (Inhalts- vs. Beziehungsaspekt) erfordert spontane Koordination synchrone Kanäle, während Wissens- und Ritualpflege asynchrone Kanäle braucht.',
    implementation: 'Synchron: Temporärer Zug-Chat pro Abfahrt inkl. 1-Tap-Sitzplatzsignalen. Asynchron: Streckenchat, wöchentliches Lernzug-Ritual und Stammtisch-RSVP. Klare Absichts-Badges verhindern Missverständnisse auf der Beziehungsebene (Watzlawick Axiom 1 & 2).'
  },
  moderation_governance: {
    id: 'moderation_governance',
    chapterNum: 3,
    chapter: '3. Kommunikationsdesign',
    title: 'Empowerment-Moderation, Governance & Cues-Filtered-Out',
    source: 'Ziegele & Heinbach (2021); Kraut & Resnick (2012); Matias (2019); Jhaver, Bruckman & Gilbert (2019); Pötzsch (2009); VL02 S. 22–24 & 31–33; VL04_1 S. 22',
    summary: 'Durch den Cues-Filtered-Out-Effekt (Pötzsch, 2009) fehlen im Textchat nonverbale Signale, was Enthemmung begünstigt. Wirksame Community Governance verbindet klare Regeln (Netiquette, Urheberrecht, Datenschutz, Meldeverfahren) mit Empowerment-Moderation als Strukturgeber, Vorbild und Offenes Ohr (Ziegele & Heinbach, 2021) sowie transparenten Begründungen bei Eingriffen (Jhaver et al., 2019).',
    implementation: 'Pflicht-Zustimmung zur Netiquette im Onboarding, proaktive Ton-Reflexion vor dem Senden (Argyle et al., 2023), Melde-/Blockierfunktion pro Beitrag und ein Host-Moderationsdialog mit kognitiven, affektiven und sozial-integrativen Vorlagen.'
  },
  ai_bridge: {
    id: 'ai_bridge',
    chapterNum: 3,
    chapter: '3. Kommunikationsdesign',
    title: 'KI als Brücke statt Ersatz & Kennzeichnung nach Art. 50 KI-VO',
    source: 'Kai Jansen (Gastvortrag 13.11.2026); Verordnung (EU) 2024/1689 Art. 50 (seit 02.08.2026); Joyce & Kraut (2006); del Rio-Chanona et al. (2024); Argyle et al. (2023); Hohenstein et al. (2023); UZH r/changemyview (2025)',
    summary: 'Wo es nur um Inhalt geht, wandert die Frage zur KI (-25% Aktivität auf Stack Overflow; del Rio-Chanona et al., 2024). Wo Beziehung trägt, muss KI ein Gerüst sein: Sie verknüpft Menschen (Brücke) und tritt sofort zurück, statt zum Knotenpunkt zu werden. Verdeckte Bots zerstören Vertrauen (UZH-Experiment, 2025); seit 2. August 2026 ist KI-Kennzeichnung nach Art. 50 KI-VO Pflicht.',
    implementation: 'Die «Strecken-Brücke (KI)» beantwortet Fragen nie selbst, sondern holt ein passendes Mitglied derselben Strecke dazu, trägt den verpflichtenden Art.-50-Hinweis und tritt zurück. Im Beamer-Dashboard wird als Kernmetrik die Mensch-zu-Mensch-Antwortquote (M2M) statt des Bot-Volumens gemessen.'
  },
  info_flows: {
    id: 'info_flows',
    chapterNum: 4,
    chapter: '4. Informationsdesign',
    title: 'Informationsarten, Informationsflüsse & Matching',
    source: 'VL02 S. 46–47; VL04_3 S. 18; Pitchfolien S. 4',
    summary: 'Informationsdesign strukturiert drei Kategorien: Informationen über Teilnehmende (Profil, Aktivität), Informationen von Teilnehmenden (UGC: Wagen-Tipps, Fragen, RSVPs) und Informationen für Teilnehmende (streckenspezifisches Matching & Abfahrten).',
    implementation: 'Echtzeit-Informationsfluss von transport.opendata.ch (Abfahrt, Gleis, Verspätung) kombiniert mit nutzergenerierten Check-ins («steigt in Winterthur ein», Wagen 7) und gefiltertem Matching pro Zug.'
  },
  privacy_design: {
    id: 'privacy_design',
    chapterNum: 4,
    chapter: '4. Informationsdesign',
    title: 'Privacy by Design, Datensparsamkeit & revDSG',
    source: 'EDPB (o. D.); VL02 S. 24; VL04_1 S. 28 (Vertraulicher Raum); Pitchfolien S. 7',
    summary: 'Datenschutz und emotionale Sicherheit sind Grundvoraussetzungen für Vertrauen in einer physisch-digitalen Pendel-Community. Datensparsamkeit reduziert Risiko und senkt die Einstiegshürde.',
    implementation: 'Strikter Verzicht auf Live-GPS-Speicherung (auch in Firebase database.rules.json blockiert!), rein fahrplanbasierte Zug-Interpolation auf der Karte, anonymes Mitfahren («Nur mitfahren» nur als Zähler sichtbar) sowie 1-Klick-JSON-Export und vollständige Datenlöschung nach revDSG.'
  },
  visual_storytelling: {
    id: 'visual_storytelling',
    chapterNum: 5,
    chapter: '5. Visuelles Design',
    title: 'Präsentationsschicht, visuelles Storytelling & Identität',
    source: 'Sammer (2017); Gaiser & Theobald (2017); Ullmann & Clawien (2020); VL02 S. 48–62; Pitchfolien S. 1 & 6',
    summary: 'Bei einer durchschnittlichen digitalen Aufmerksamkeitsspanne von 8 Sekunden (kürzer als beim Goldfisch; VL02 S. 60) entscheidet klare Usability und visuelles Storytelling über Akzeptanz. Die Optik muss die kollektive Identität der Community widerspiegeln (VL02 S. 48).',
    implementation: 'Mobile-First Card-UI mit ruhigem HSG-Tannengrün (#0f5c32), warmem Sand (#e3d9c6) und Akzent-Taubenblau (#7ba7b3). Das Logo zeigt zwei getrennte Pendellinien, die an einem gemeinsamen Knotenpunkt zusammenlaufen; die animierte Korridorkarte macht die Story im Hörsaal unmittelbar visuell erlebbar.'
  },
  cold_start_viral: {
    id: 'cold_start_viral',
    chapterNum: 6,
    chapter: '6. Community Management',
    title: 'Cold Start, Bindeglied Offline↔Online & Shared Media',
    source: 'BVCM (2010, 2016); Kreutzer (2021: Owned/Paid/Earned/Shared Media); Arribas (2015: Two-Step Flow); VL01 Einführung S. 36–37; VL03 S. 10 & 19; Pitchfolien S. 7–8',
    summary: 'In der Cold-Start-Phase verhindern leere Räume die Beteiligung (44% vs. 56% Wiederkehr nach erster Antwort; Joyce & Kraut, 2006). Erfolgreiches Community Management wirkt als Bindeglied zwischen Online und Offline, startet eng fokussiert auf einer Nische und nutzt lokale Meinungsführer (Two-Step Flow) für organisches Word-of-Mouth (Shared Media).',
    implementation: 'Start ausschliesslich auf der Pilotstrecke Zürich HB ↔ St. Gallen mit eigenen Streckenhosts aus dem Gründungsteam, wöchentlichem Lernzug, Offline-Stammtisch am Gleis 3 und passwortlosem QR-Beitritt für sofortige Live-Traktion.'
  },
  nudging: {
    id: 'nudging',
    chapterNum: 6,
    chapter: '6. Community Management',
    title: 'Digital Nudging, Fogg-Trigger & Hooked statt Addictive Design',
    source: 'Weinmann, Schneider & vom Brocke (2016, 2018); Thaler & Sunstein (2003, 2008); Fogg (1999, 2003, 2009); Eyal (2014); Oinas-Kukkonen & Harjumaa (2008); Cialdini (2007); Roberts & David (2023); VL03 S. 40–56; VL04_1 S. 6–29',
    summary: 'Nach Fogg (2009) entsteht Zielverhalten nur, wenn Motivation, Fähigkeit (Ability) und Trigger zusammentreffen. Während Addictive Design Verlustaversion, Endlos-Feeds und schädliche Telepräsenz/FOMO ausnutzt (Roberts & David, 2023), gestaltet ethisches Digital Nudging (Weinmann et al., 2016) Entscheidungsumgebungen transparent und freiwillig (liberaler Paternalismus).',
    implementation: 'Hohe Ability durch 1-Tap-Aktionen («Zum Lernen dazusetzen», schnelle Wagen-Impulse), positiver Social Proof durch sichtbare Mitpendelnde, aber bewusst abschaltbare Gamification/Nudges im Profil – kein unendliches Scrollen, kein künstlicher Zeitdruck.'
  },
  psychology_rules: {
    id: 'psychology_rules',
    chapterNum: 6,
    chapter: '6. Community Management',
    title: '10 psychologische Gestaltungsregeln & Sense of Community',
    source: 'Schaffner et al. (2012); Vivian (2021); Thaler (1980: Endowment); Norton (2009: IKEA-Effekt); VL04_1 S. 13–14, 23 & 28–29',
    summary: 'Sense of Community entsteht durch wahrgenommene Ähnlichkeit, wechselseitige Abhängigkeit und geteiltes Vertrauen. Die 10 Übertragungsregeln betonen Nischenfokus, gemeinsame Symbole, eigenes Invest (IKEA-/Endowment-Effekt), emotionale Sicherheit, Mitbestimmung und das Zelebrieren gemeinsamer Ziele.',
    implementation: 'HSG-Nische + streckenspezifisches Pendelprofil (eigenes Invest), Wartelisten-Mitbestimmung für neue Achsen (IKEA-Effekt) und gemeinsame Zielanzeige beim Erreichen der kritischen Masse.'
  }
});

export function getTheoryByChapter(chapterNum = null) {
  const entries = Object.values(THEORY);
  if (chapterNum === null) return entries;
  return entries.filter((e) => e.chapterNum === Number(chapterNum));
}
