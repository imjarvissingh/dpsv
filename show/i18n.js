/* Rang-e-Bachpan show page: English | हिंदी language switch (preview).
   English is the page as written. Hindi is applied on top from the dictionaries below,
   so the English page, the booking logic, Jodo links and tracking stay untouched.
   Choice: ?lang=hi / ?lang=en in the URL wins, then the saved choice (localStorage), else English. */
(function () {
  "use strict";
  var KEY = "dps-show-lang";
  var page = /privacy\.html$/.test(location.pathname) ? "privacy" : "show";

  function readSaved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(l) { try { localStorage.setItem(KEY, l); } catch (e) {} }
  var q = null;
  try { q = new URLSearchParams(location.search).get("lang"); } catch (e) {}
  var lang = (q === "hi" || q === "en") ? q : (readSaved() === "hi" ? "hi" : "en");
  if (q === "hi" || q === "en") save(q);
  document.documentElement.lang = lang;

  /* Devanagari font, loaded only for Hindi visitors. */
  if (lang === "hi") {
    var f = document.createElement("link");
    f.rel = "stylesheet";
    f.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700;800&family=Noto+Serif+Devanagari:wght@500;600;700&display=swap";
    document.head.appendChild(f);
  }

  /* ---------- Hindi copy ---------- */
  var T = {
"scroll": "नीचे देखें",
"Break": "अंतराल",
"5:05 PM": "शाम 5:05 बजे",
"Help:": "मदद:",
"Couldn’t confirm your seats. Please retry before paying.": "आपकी सीटों की पुष्टि नहीं हो सकी। कृपया भुगतान करने से पहले फिर से प्रयास करें।",
"Welcome back. We kept what you had typed so far. The ticket types have changed, so please choose your section and seats again.": "फिर से स्वागत है। आपने अब तक जो भरा था, वह सहेजा हुआ है। टिकट की श्रेणियाँ बदल गई हैं, इसलिए कृपया अपना सेक्शन और सीटें फिर से चुनें।",
"Parking": "पार्किंग",
"Where to park": "गाड़ी कहाँ लगाएँ",
"Parking facility is available at Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi.": "रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी में पार्किंग की सुविधा उपलब्ध है।",
"Indoor auditorium.": "इनडोर ऑडिटोरियम।",
"No entry for late arrivals.": "देर से आने वालों को प्रवेश नहीं मिलेगा।",
"Is parking available?": "क्या पार्किंग की सुविधा उपलब्ध है?",
"Can late arrivals enter?": "क्या देर से आने वाले प्रवेश कर सकते हैं?",
"Who should I contact with questions about the show?": "कार्यक्रम से जुड़े प्रश्नों के लिए मैं किससे संपर्क करूँ?",
"Gates open at Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy. No entry for late arrivals.": "रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी के द्वार खुलेंगे। अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें। देर से आने वालों को प्रवेश नहीं मिलेगा।",
"Ms Chandrani Roy": "सुश्री चंद्राणी रॉय",
"Mr. Gunjan Shukla": "श्री गुंजन शुक्ला",
"Mr. Satyam Mishra": "श्री सत्यम मिश्रा",
"40 minutes · Aarambh students": "40 मिनट · आरंभ के विद्यार्थी",
"70 minutes · Students of Delhi Public School Varanasi": "70 मिनट · दिल्ली पब्लिक स्कूल वाराणसी के विद्यार्थी",
"After a 15-minute break, Shakespeare’s Macbeth takes the stage at Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi.": "15 मिनट के अंतराल के बाद रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी के मंच पर शेक्सपियर का मैकबेथ।",
"Sunday, 31 January 2027 · 4:00 PM to 8:00 PM · Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi": "रविवार, 31 जनवरी 2027 · शाम 4:00 से रात 8:00 बजे तक · रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी",
"Kashi has always told its stories by the river. This January, its children tell them.": "काशी ने सदा नदी के किनारे अपनी कहानियाँ सुनाई हैं। इस जनवरी, ये कहानियाँ काशी के बच्चे सुनाएँगे।",
"Varanasi doesn't keep its culture in museums. It lives in the evening aarti, in the music of its lanes, in stories passed from one generation to the next.": "वाराणसी अपनी संस्कृति को संग्रहालयों में बंद नहीं रखता। वह जीवित है सांध्य आरती में, गलियों के संगीत में, और उन कहानियों में जो एक पीढ़ी से दूसरी पीढ़ी तक पहुँचती हैं।",
"For 25 years, Delhi Public School, Varanasi has had the privilege of educating this city's children. Now they step into the light to give something back.": "पच्चीस वर्षों से दिल्ली पब्लिक स्कूल, वाराणसी को इस नगर के बच्चों को शिक्षा देने का सौभाग्य मिला है। अब यही बच्चे मंच की रौशनी में उतरेंगे, अपने नगर को कुछ लौटाने के लिए।",
"Rang-e-Bachpan: two plays, live on one stage, in one unforgettable evening.": "रंग-ए-बचपन: दो नाटकों की सजीव प्रस्तुति, एक ही मंच पर, एक अविस्मरणीय शाम में।",
"In Ganga ki Pukar, Maa Ganga finds her voice. Are we ready to hear what she has to say?": "“गंगा की पुकार” में माँ गंगा को मिलती है अपनी वाणी। क्या हम तैयार हैं वह सुनने के लिए, जो माँ गंगा कहना चाहती हैं?",
"In Macbeth, Shakespeare's storm of ambition, power and guilt breaks over the stage, brought to life by our young performers.": "“मैकबेथ” में शेक्सपियर ने महत्वाकांक्षा, सत्ता और अपराधबोध का जो तूफ़ान रचा है, वह हमारे युवा कलाकारों की प्रस्तुति से मंच पर जीवंत हो उठता है।",
"One play takes you back to your roots. The other takes you deep into the human heart.": "एक नाटक आपको आपकी जड़ों की ओर लौटा ले जाता है। दूसरा आपको मानव हृदय की गहराइयों तक पहुँचाता है।",
"Bring your parents. Bring your children. Bring the friend who has forgotten what live theatre feels like.": "माता-पिता को साथ लाइए। बच्चों को साथ लाइए। और उस मित्र को भी लाइए, जो भूल चुका है कि जीवंत रंगमंच का अनुभव कैसा होता है।",
"Varanasi, are you ready?": "वाराणसी, क्या आप तैयार हैं?",
"Sunday, 31 January 2027 | Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi": "रविवार, 31 जनवरी 2027 | रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी",
"Book your seats": "अपनी सीटें बुक करें",
"Visitor information": "आगंतुकों के लिए जानकारी",
"Both performances are included in every ticket, separated by a 15-minute break.": "हर टिकट में दोनों प्रस्तुतियाँ शामिल हैं, बीच में 15 मिनट के अंतराल के साथ।",
"It is an evening of live theatre for the whole family, with two plays: an original story of the Ganga and Shakespeare's Macbeth.": "यह पूरे परिवार के लिए जीवंत रंगमंच की एक शाम है, जिसमें दो नाटक हैं: गंगा की एक मौलिक कहानी और शेक्सपियर का मैकबेथ।",
"Duration: 40 min · Event time: Sunday, 31 January 2027 · 4:00 PM to 8:00 PM": "अवधि: 40 मिनट · कार्यक्रम का समय: रविवार, 31 जनवरी 2027 · शाम 4:00 से रात 8:00 बजे तक",
"Duration: 70 min · Event time: Sunday, 31 January 2027 · 4:00 PM to 8:00 PM": "अवधि: 70 मिनट · कार्यक्रम का समय: रविवार, 31 जनवरी 2027 · शाम 4:00 से रात 8:00 बजे तक",
"Performed by students of Delhi Public School Varanasi": "प्रस्तुति: दिल्ली पब्लिक स्कूल वाराणसी के विद्यार्थी",
"Gates open at Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy.": "रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी के द्वार खुलेंगे। अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें।",
"Event time: Sunday, 31 January 2027 · 4:00 PM to 8:00 PM": "कार्यक्रम का समय: रविवार, 31 जनवरी 2027 · शाम 4:00 से रात 8:00 बजे तक",
"40 minutes · by Aarambh students": "40 मिनट · आरंभ के विद्यार्थियों द्वारा",
"70 minutes · by students of Delhi Public School Varanasi": "70 मिनट · दिल्ली पब्लिक स्कूल वाराणसी के विद्यार्थियों द्वारा",
"Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi. Indoor auditorium.": "रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी। इनडोर ऑडिटोरियम।",
"Where is the show being held?": "कार्यक्रम कहाँ होगा?",
"Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi.": "रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी।",
"Delhi Public School, Varanasi invites families across the city to an evening of live student theatre at Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi.": "दिल्ली पब्लिक स्कूल, वाराणसी शहर के सभी परिवारों को रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी में विद्यार्थियों के जीवंत रंगमंच की एक ख़ास शाम के लिए आमंत्रित करता है।",
"Play two · 70 minutes · Main-school learners": "दूसरा नाटक · 70 मिनट · दिल्ली पब्लिक स्कूल वाराणसी के विद्यार्थी",
"After a 15-minute break, Shakespeare’s Macbeth takes the stage at Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi. Both plays are included in every ticket.": "15 मिनट के अंतराल के बाद रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी के मंच पर शेक्सपियर का मैकबेथ। हर टिकट में दोनों नाटक शामिल हैं।",
"Sunday, 31 January 2027 · Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi": "रविवार, 31 जनवरी 2027 · रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी",
"Second play · 70 minutes · by students of Delhi Public School Varanasi": "दूसरा नाटक · 70 मिनट · दिल्ली पब्लिक स्कूल वाराणसी के विद्यार्थियों द्वारा",
"How will my booking be checked?": "मेरी बुकिंग की जाँच कैसे होगी?",
"If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy.": "अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें।",
"Yes. Tickets are best booked online. Tickets will also be sold at the ticket counter at the venue on 31 January from 3 PM, subject to availability. Counter payments are by UPI only, at the same prices: Diamond ₹999, Gold ₹599.": "हाँ। टिकट ऑनलाइन बुक करना सबसे अच्छा है। 31 जनवरी को दोपहर 3 बजे से, सीटें उपलब्ध होने पर, स्थान पर बने टिकट काउंटर पर भी टिकट मिलेंगे। काउंटर पर भुगतान केवल UPI से होगा, और कीमतें वही रहेंगी: डायमंड ₹999, गोल्ड ₹599।",
"4:00 PM to 8:00 PM": "शाम 4:00 से रात 8:00 बजे तक",
"8:00 PM": "रात 8:00 बजे",
"Time": "समय",
"The event runs from 4:00 PM to 8:00 PM. Audience entry opens at 3:30 PM. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy. Tickets will also be sold at the venue counter on 31 January from 3 PM, subject to availability, by UPI only, at the same prices: Diamond ₹999, Gold ₹599.": "कार्यक्रम शाम 4:00 से रात 8:00 बजे तक चलेगा। दर्शकों का प्रवेश दोपहर 3:30 बजे से है। अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें। 31 जनवरी को दोपहर 3 बजे से, सीटें उपलब्ध होने पर, स्थान पर बने टिकट काउंटर पर भी टिकट मिलेंगे। काउंटर पर भुगतान केवल UPI से होगा, और कीमतें वही रहेंगी: डायमंड ₹999, गोल्ड ₹599।",
"Sunday, 31 January 2027 · 4:00 PM to 8:00 PM": "रविवार, 31 जनवरी 2027 · शाम 4:00 से रात 8:00 बजे तक",
"Sunday, 31 January 2027 · 4:00 PM to 8:00 PM · Rudraksh, Sigra": "रविवार, 31 जनवरी 2027 · शाम 4:00 से रात 8:00 बजे तक · रुद्राक्ष, सिगरा",
"The event ends at 8:00 PM.": "कार्यक्रम रात 8:00 बजे समाप्त होगा।",
"DPS·V · 25": "DPS · 25",
"Delhi Public School, Varanasi": "दिल्ली पब्लिक स्कूल, वाराणसी",
"Delhi Public School, Varanasi invites families across the city to an evening of live student theatre at Rudraksh.": "दिल्ली पब्लिक स्कूल, वाराणसी शहर के सभी परिवारों को रुद्राक्ष में विद्यार्थियों के जीवंत रंगमंच की एक ख़ास शाम के लिए आमंत्रित करता है।",
"Play one · 40 minutes · Aarambh students": "पहला नाटक · 40 मिनट · आरंभ के विद्यार्थी",
"Twenty years after Kashi gathered by the Ganga to pray for peace, Aarambh’s students give the river a voice on stage.": "काशी के गंगा तट पर शांति की प्रार्थना के बीस साल बाद, आरंभ के विद्यार्थी मंच पर नदी को आवाज़ दे रहे हैं।",
"After a 15-minute break, Shakespeare’s Macbeth takes the Rudraksh stage.": "15 मिनट के अंतराल के बाद रुद्राक्ष के मंच पर शेक्सपियर का मैकबेथ।",
"After a 15-minute break, Shakespeare’s Macbeth takes the Rudraksh stage. Both plays are included in every ticket.": "15 मिनट के अंतराल के बाद रुद्राक्ष के मंच पर शेक्सपियर का मैकबेथ। हर टिकट में दोनों नाटक शामिल हैं।",
"Choose your seats": "अपनी सीटें चुनें",
"Sunday, 31 January 2027 · Rudraksh, Sigra": "रविवार, 31 जनवरी 2027 · रुद्राक्ष, सिगरा",
"Plan your arrival": "पहुँचने का समय",
"Families and students from any school in Varanasi are welcome. Numbered seating: Diamond ₹999 (Rows B–J), Gold ₹599 (Rows K–AE).": "वाराणसी के किसी भी स्कूल के परिवार और विद्यार्थी सादर आमंत्रित हैं। नंबर वाली सीटें: डायमंड ₹999 (कतार B–J), गोल्ड ₹599 (कतार K–AE)।",
"How the evening unfolds": "शाम का कार्यक्रम",
"Gates open at Rudraksh. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy.": "रुद्राक्ष के द्वार खुलेंगे। अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें।",
"The stage opens for the evening.": "शाम की पहली प्रस्तुति से मंच सजेगा।",
"Short interval between the two plays. Food stalls are outside the auditorium.": "दोनों नाटकों के बीच छोटा अंतराल। खाने-पीने के स्टॉल ऑडिटोरियम के बाहर हैं।",
"15 min": "15 मिनट",
"Book Your Tickets": "अपने टिकट बुक करें",
"Can I buy tickets at the venue?": "क्या मैं स्थल पर टिकट ख़रीद सकता हूँ?",
"Does one ticket cover both plays?": "क्या एक टिकट में दोनों नाटक शामिल हैं?",
"Yes. Every ticket includes both When the River Calls and Macbeth. One ticket admits one person.": "हाँ। हर टिकट में गंगा की पुकार (When the River Calls) और मैकबेथ दोनों नाटक शामिल हैं। एक टिकट पर एक व्यक्ति प्रवेश कर सकता है।",

"Skip to booking": "बुकिंग पर जाएँ",
"Skip intro": "शुरुआत छोड़ें",
"Programme in": "कार्यक्रम शुरू होने में",
"For families": "परिवारों के लिए",
"Plays": "नाटक",
"Timings": "समय",
"Tickets": "टिकट",
"Venue": "स्थान",
"FAQ": "सवाल-जवाब",
"Book tickets": "टिकट बुक करें",
"Sections": "पेज के हिस्से",
"Rang-e-Bachpan: The Joy of Expression, top of page": "रंग-ए-बचपन: अभिव्यक्ति का आनंद, पेज के ऊपर जाएँ",
"Delhi Public School, Varanasi presents": "दिल्ली पब्लिक स्कूल, वाराणसी प्रस्तुत करता है",
"Rang-e-Bachpan": "रंग-ए-बचपन",
"The Joy of Expression": "अभिव्यक्ति का आनंद",
"Live performance by our learners. Two plays. One evening.": "हमारे बच्चों की जीवंत प्रस्तुति। दो नाटक। एक ही शाम।",
"25 Years of DPS Legacy": "DPS की विरासत के 25 वर्ष",
"Date": "तारीख़",
"Sunday, 31 January 2027": "रविवार, 31 जनवरी 2027",
"Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi": "रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी",
"Indoor auditorium": "इनडोर ऑडिटोरियम",
"Diamond ₹999 · Gold ₹599": "डायमंड ₹999 · गोल्ड ₹599",
"Per person · both plays included": "प्रति व्यक्ति · दोनों नाटक शामिल",
"Book your tickets": "टिकट बुक करें",
"Plan your evening": "शाम की योजना बनाएँ",
"1 ticket": "1 टिकट",
"= 1 person": "= 1 व्यक्ति",
"One ticket admits one person. Read the ticket information.": "एक टिकट पर एक व्यक्ति। टिकट की जानकारी पढ़ें।",
"Scroll to discover": "आगे देखें",
"Show details": "शो की जानकारी",
"Rang-e-Bachpan: The Joy of Expression. Live performance by our learners. Two plays. One evening. When the River Calls and Macbeth, Sunday 31 January 2027, Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi.": "रंग-ए-बचपन: अभिव्यक्ति का आनंद। हमारे बच्चों की जीवंत प्रस्तुति। दो नाटक। एक ही शाम। गंगा की पुकार (When the River Calls) और मैकबेथ, रविवार 31 जनवरी 2027, रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी।",
"Two plays, one evening": "दो नाटक, एक शाम",
"Open to everyone": "सभी के लिए खुला",
"Numbered seats": "नंबर वाली सीटें",
"1 ticket = 1 person": "1 टिकट = 1 व्यक्ति",
"What they will see": "बच्चे क्या देखेंगे",
"Age guidance": "उम्र से जुड़ी सलाह",
"How long it runs": "कार्यक्रम कितनी देर चलेगा",
"Indoors, whatever the weather": "इनडोर हॉल, मौसम चाहे जैसा हो",
"The show is in the indoor auditorium of Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi, so the January cold stays outside.": "शो रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी के इनडोर ऑडिटोरियम में है, तो जनवरी की ठंड बाहर ही रहेगी।",
"Sit together": "साथ बैठें",
"Seats are numbered. Choose seats next to each other when you book, so the family sits together.": "सीटों पर नंबर हैं। बुकिंग करते समय अगल-बगल की सीटें चुनें, ताकि पूरा परिवार साथ बैठे।",
"Arrive early": "जल्दी पहुँचें",
"Made for families with children, including children aged 8 to 12: two live plays on one big stage, stories, music and drama, all in one Sunday evening.": "बच्चों वाले परिवारों के लिए, 8 से 12 साल के बच्चों समेत: एक बड़े मंच पर दो जीवंत नाटक, कहानियाँ, संगीत और अभिनय, सब एक ही रविवार की शाम।",
"On stage": "मंच पर",
"Both plays are included in every ticket.": "हर टिकट में दोनों नाटक शामिल हैं।",
"When the River Calls": "गंगा की पुकार (When the River Calls)",
"Ganga ki Pukar": "गंगा की पुकार",
"Performed by Aarambh students": "प्रस्तुति: आरंभ के विद्यार्थी",
"On 31 January 2007, Kashi gathered by the Ganga to pray for peace. Twenty years later, Aarambh’s students give the river a voice in Ganga ki Pukar, a live theatrical presentation.": "31 जनवरी 2007 को काशी गंगा किनारे शांति की प्रार्थना के लिए जुटी थी। बीस साल बाद, आरंभ के विद्यार्थी \"गंगा की पुकार\" में नदी को आवाज़ देते हैं, एक जीवंत रंगमंचीय प्रस्तुति में।",
"Concept and script": "कॉन्सेप्ट और पटकथा",
"Design, scenography and direction": "डिज़ाइन, मंच-सज्जा और निर्देशन",
"Assistant director": "सहायक निर्देशक",
"Macbeth": "मैकबेथ",
"Performed by main-school learners": "प्रस्तुति: मेन स्कूल के विद्यार्थी",
"31 January 1606. The Gunpowder Plot’s aftermath echoed in Shakespeare’s Macbeth. 421 years later, DPS VARANASI brings that echo to life in a live theatrical presentation.": "31 जनवरी 1606। गनपाउडर प्लॉट के बाद की हलचल शेक्सपियर के मैकबेथ में गूँजी। 421 साल बाद, DPS वाराणसी उस गूँज को एक जीवंत रंगमंचीय प्रस्तुति में जीवंत करता है।",
"Written, directed and scenographed by": "लेखन, निर्देशन और मंच-सज्जा",
"Poster for When the River Calls": "गंगा की पुकार (When the River Calls) का पोस्टर",
"Poster for Macbeth": "मैकबेथ का पोस्टर",
"Programme flow": "कार्यक्रम की रूपरेखा",
"31 January 2027": "31 जनवरी 2027",
"3:00 PM – 5:00 PM": "दोपहर 3:00 – शाम 5:00 बजे",
"Arrival and registration": "आगमन और रजिस्ट्रेशन",
"Guests and parents arrive and register. Tickets are also sold at the ticket counter.": "अतिथि और अभिभावक पहुँचते हैं और रजिस्ट्रेशन करते हैं। टिकट काउंटर पर भी टिकट मिलेंगे।",
"Audience entry and seating": "दर्शकों का प्रवेश और बैठना",
"Introduction by the anchors": "एंकर द्वारा परिचय",
"4:45 PM – 4:50 PM": "शाम 4:45 – 4:50 बजे",
"Welcome of the Chief Guest and dignitaries": "मुख्य अतिथि और गणमान्य अतिथियों का स्वागत",
"We welcome our Chief Guest and dignitaries.": "हम अपने मुख्य अतिथि और गणमान्य अतिथियों का स्वागत करते हैं।",
"4:50 PM – 4:55 PM": "शाम 4:50 – 4:55 बजे",
"Ceremonial lamp lighting": "दीप प्रज्वलन",
"The ceremonial lighting of the lamp.": "विधिवत दीप प्रज्वलन।",
"4:55 PM – 5:00 PM": "शाम 4:55 – 5:00 बजे",
"Felicitation of dignitaries": "गणमान्य अतिथियों का सम्मान",
"We honour our dignitaries.": "हम अपने गणमान्य अतिथियों का सम्मान करते हैं।",
"5:00 PM – 5:05 PM": "शाम 5:00 – 5:05 बजे",
"Introduction to Rang-e-Bachpan": "रंग-ए-बचपन का परिचय",
"A welcome to Rang-e-Bachpan: The Joy of Expression.": "रंग-ए-बचपन: अभिव्यक्ति का आनंद में आपका स्वागत।",
"5:05 PM onwards": "शाम 5:05 बजे से",
"Opening act": "उद्घाटन प्रस्तुति",
"A musical and visual presentation.": "संगीत और दृश्यों से सजी प्रस्तुति।",
"When the River Calls (Ganga ki Pukar)": "गंगा की पुकार (When the River Calls)",
"First play · 40 minutes · by Aarambh students": "पहला नाटक · 40 मिनट · आरंभ के विद्यार्थियों द्वारा",
"Short break": "छोटा अंतराल",
"15 minutes. Food stalls are outside the auditorium.": "15 मिनट। खाने के स्टॉल ऑडिटोरियम के बाहर हैं।",
"Second play · 70 minutes · by main-school learners": "दूसरा नाटक · 70 मिनट · मेन स्कूल के विद्यार्थियों द्वारा",
"Show ends": "शो समाप्त",
"Guests": "अतिथि",
"Diamond": "डायमंड",
"Gold": "गोल्ड",
"₹999": "₹999",
"₹599": "₹599",
"Rows B–J · closest to the stage": "पंक्ति B–J · मंच के सबसे पास",
"Choose Diamond seats →": "डायमंड सीटें चुनें →",
"Rows K–AE": "पंक्ति K–AE",
"Choose Gold seats →": "गोल्ड सीटें चुनें →",
"Prices are per person. Row A is kept for guests.": "कीमतें प्रति व्यक्ति हैं। पंक्ति A अतिथियों के लिए रखी गई है।",
"Ticket prices": "टिकट की कीमतें",
"Rotary & Round Table": "रोटरी और राउंड टेबल",
"Special offer for Rotary and Round Table members": "रोटरी और राउंड टेबल सदस्यों के लिए खास ऑफ़र",
"Please read before you book": "बुक करने से पहले ज़रूर पढ़ें",
"3:30 PM": "दोपहर 3:30 बजे",
"Book Your Seats": "अपनी सीटें बुक करें",
"🎟️ Book Your Tickets": "🎟️ टिकट बुक करें",
"Pay now": "अभी भुगतान करें",
"Enter payment details": "भुगतान की जानकारी भरें",
"Start a new booking": "नई बुकिंग शुरू करें",
"Start over": "फिर से शुरू करें",
"Choose your tickets": "अपने टिकट चुनें",
"Tickets are best booked online. Tickets will also be sold at the ticket counter at the venue on 31 January from 3 PM, subject to availability. Counter payments are by UPI only, at the same prices: Diamond ₹999, Gold ₹599.": "टिकट ऑनलाइन बुक करना सबसे अच्छा है। 31 जनवरी को दोपहर 3 बजे से, सीटें उपलब्ध होने पर, स्थान पर बने टिकट काउंटर पर भी टिकट मिलेंगे। काउंटर पर भुगतान केवल UPI से होगा, और कीमतें वही रहेंगी: डायमंड ₹999, गोल्ड ₹599।",
"Auditorium overview": "ऑडिटोरियम का नक्शा",
"Tap a price section to open its numbered seats.": "किसी कीमत वाले हिस्से पर टैप करें, उसकी नंबर वाली सीटें खुल जाएँगी।",
"STAGE": "मंच",
"Row A": "पंक्ति A",
"Guests only": "केवल अतिथियों के लिए",
"Rows B–J": "पंक्ति B–J",
"CROSS AISLE": "बीच का रास्ता",
"How many tickets?": "कितने टिकट चाहिए?",
"One ticket fewer": "एक टिकट कम",
"One ticket more": "एक टिकट ज़्यादा",
"Choose a ticket type": "टिकट की श्रेणी चुनें",
"One ticket covers both performances. Up to 10 tickets per booking.": "एक टिकट में दोनों प्रस्तुतियाँ शामिल हैं। एक बुकिंग में अधिकतम 10 टिकट।",
"Your choices": "आपके विकल्प",
"Leave both empty if you like. You can still book: nothing is saved on our server until you press \"Save booking & go to payment\".": "चाहें तो दोनों खाली छोड़ दें। आप फिर भी बुक कर सकते हैं: जब तक आप \"बुकिंग सहेजें और भुगतान पर जाएँ\" नहीं दबाते, हमारे सर्वर पर कुछ भी सहेजा नहीं जाता।",
"Your details": "आपकी जानकारी",
"10 digits. You can type +91 or 0 first; we will tidy it.": "10 अंक। आप पहले +91 या 0 भी लिख सकते हैं; हम उसे ठीक कर देंगे।",
"Yes": "हाँ",
"No": "नहीं",
"Pay, then tell us": "भुगतान करें, फिर हमें बताएँ",
"Opens the school's secure Jodo payment page in a new tab. Keep this page open, then come back and fill in the details below.": "स्कूल का सुरक्षित Jodo भुगतान पेज नए टैब में खुलेगा। यह पेज खुला रखें, फिर वापस आकर नीचे जानकारी भरें।",
"Or scan to pay": "या स्कैन करके भुगतान करें",
"Scan with your phone camera or any UPI app. Pay the exact total shown above.": "फ़ोन के कैमरे या किसी भी UPI ऐप से स्कैन करें। ऊपर दिखाई गई पूरी राशि ही भरें।",
"QR code for the school's Jodo payment page": "स्कूल के Jodo भुगतान पेज का QR कोड",
"After you pay": "भुगतान के बाद",
"Find it on your payment receipt (usually 12 digits; letters are fine too).": "यह आपकी भुगतान रसीद पर मिलेगा (आमतौर पर 12 अंक; अक्षर भी हो सकते हैं)।",
"Upload the screenshot to Google Drive or Google Photos, set sharing to \"Anyone with the link\", and paste the link here. Dropbox and Imgur links also work.": "स्क्रीनशॉट Google Drive या Google Photos पर अपलोड करें, शेयरिंग \"Anyone with the link\" पर रखें और लिंक यहाँ पेस्ट करें। Dropbox और Imgur के लिंक भी चलेंगे।",
"Booking progress": "बुकिंग की प्रगति",
"Stage at the front": "सामने मंच",
"Select seats to continue": "आगे बढ़ने के लिए सीटें चुनें",
"Choose a section": "कोई हिस्सा चुनें",
"Back": "पीछे",
"Next": "आगे",
"Next: your details": "आगे: आपकी जानकारी",
"Continue": "आगे बढ़ें",
"Save booking & go to payment": "बुकिंग सहेजें और भुगतान पर जाएँ",
"Submit payment details": "भुगतान की जानकारी भेजें",
"Saving…": "सहेजा जा रहा है…",
"Submitting…": "भेजा जा रहा है…",
"Checking seats…": "सीटें जाँची जा रही हैं…",
"Done": "पूरा",
"Booking complete": "बुकिंग पूरी हुई",
"Payment": "भुगतान",
"Total": "कुल",
"Seats": "सीटें",
"Status": "स्थिति",
"Payment pending": "भुगतान बाकी",
"Sold out": "सभी सीटें बिक गईं",
"Choose numbered seats": "सीट नंबर चुनें",
"Choose a ticket tier to see available seats.": "खाली सीटें देखने के लिए टिकट की श्रेणी चुनें।",
"Row": "पंक्ति",
"Find seats together": "साथ वाली सीटें खोजें",
"Refresh": "फिर से देखें",
"View all sections": "सभी हिस्से देखें",
"Swipe sideways for the full row. Use arrow keys to move between seats.": "पूरी पंक्ति देखने के लिए बगल में स्वाइप करें। सीटों के बीच जाने के लिए ऐरो कुंजियाँ दबाएँ।",
"Available": "खाली",
"Selected": "चुनी गई",
"Unavailable": "उपलब्ध नहीं",
"Seat blocks": "सीट ब्लॉक",
"No seats selected.": "अभी कोई सीट नहीं चुनी गई।",
"Remove a seat first or increase your quantity.": "पहले कोई सीट हटाएँ या टिकट की संख्या बढ़ाएँ।",
"Checking seat availability…": "खाली सीटें जाँची जा रही हैं…",
"Pick your seats or find a group in one step.": "अपनी सीटें खुद चुनें या एक क्लिक में साथ वाली सीटें खोजें।",
"Seats didn’t load. Tap Refresh to try again.": "सीटें लोड नहीं हुईं। फिर कोशिश करने के लिए \"फिर से देखें\" दबाएँ।",
"Please choose Diamond or Gold.": "कृपया डायमंड या गोल्ड चुनें।",
"Please choose Yes or No.": "कृपया हाँ या नहीं चुनें।",
"Please tick the box to agree, so we can keep your details for the tickets.": "कृपया सहमति के लिए बॉक्स पर टिक करें, ताकि हम टिकट के लिए आपकी जानकारी रख सकें।",
"Please enter your full name.": "कृपया अपना पूरा नाम लिखें।",
"Please enter your mobile number.": "कृपया अपना मोबाइल नंबर लिखें।",
"Please enter a 10-digit mobile number. You can start with +91 or 0.": "कृपया 10 अंकों का मोबाइल नंबर लिखें। शुरुआत में +91 या 0 लगा सकते हैं।",
"Indian mobile numbers start with 6, 7, 8 or 9. Please check the number.": "भारतीय मोबाइल नंबर 6, 7, 8 या 9 से शुरू होते हैं। कृपया नंबर जाँच लें।",
"That email doesn't look right. Check it, or leave it empty.": "यह ईमेल सही नहीं लग रहा। जाँच लें, या इसे खाली छोड़ दें।",
"Please enter your child's class, e.g. VII-B.": "कृपया अपने बच्चे की कक्षा लिखें, जैसे VII-B।",
"Please enter the transaction ID / UTR from your receipt.": "कृपया अपनी रसीद से ट्रांज़ैक्शन ID / UTR लिखें।",
"Use only letters and numbers (6 to 40 characters).": "केवल अक्षर और अंक लिखें (6 से 40 अक्षर)।",
"Please choose the date you paid.": "कृपया भुगतान की तारीख़ चुनें।",
"The payment date can't be in the future.": "भुगतान की तारीख़ आगे की नहीं हो सकती।",
"Please paste the link to your payment screenshot.": "कृपया अपने भुगतान के स्क्रीनशॉट का लिंक पेस्ट करें।",
"Paste the full link, starting with https://": "पूरा लिंक पेस्ट करें, जो https:// से शुरू हो।",
"Please use a link from Google Drive, Google Photos, Dropbox or Imgur.": "कृपया Google Drive, Google Photos, Dropbox या Imgur का लिंक इस्तेमाल करें।",
"The screenshot link must be from Google Drive, Google Photos, Dropbox or Imgur.": "स्क्रीनशॉट का लिंक Google Drive, Google Photos, Dropbox या Imgur का होना चाहिए।",
"Please check your seat selection.": "कृपया अपनी चुनी हुई सीटें जाँच लें।",
"Please check the highlighted details.": "कृपया लाल निशान वाली जानकारी जाँच लें।",
"Some seats are no longer available. Nothing was charged. Please pick new seats.": "कुछ सीटें अब उपलब्ध नहीं हैं। कोई पैसा नहीं कटा। कृपया नई सीटें चुनें।",
"There have already been several bookings with this mobile number in the last hour. Please finish the payment for your earlier booking, or try again after an hour. Need more tickets? One booking can have up to 10.": "पिछले एक घंटे में इस मोबाइल नंबर से कई बुकिंग हो चुकी हैं। कृपया अपनी पिछली बुकिंग का भुगतान पूरा करें, या एक घंटे बाद फिर कोशिश करें। और टिकट चाहिए? एक बुकिंग में अधिकतम 10 टिकट हो सकते हैं।",
"The booking page is very busy right now. Nothing was charged. Please wait a minute and try again.": "बुकिंग पेज पर अभी बहुत भीड़ है। कोई पैसा नहीं कटा। कृपया एक मिनट रुककर फिर कोशिश करें।",
"The connection is taking too long. No payment was taken. Tap Save again to resume the same booking.": "कनेक्शन में बहुत समय लग रहा है। कोई भुगतान नहीं हुआ। उसी बुकिंग को जारी रखने के लिए फिर से Save दबाएँ।",
"Your booking is saved. Payment hasn’t started. Tap Save again to open Jodo payment instructions.": "आपकी बुकिंग सहेज ली गई है। भुगतान शुरू नहीं हुआ। Jodo भुगतान की जानकारी खोलने के लिए फिर से Save दबाएँ।",
"We couldn’t confirm the booking yet. No payment was taken. Check your connection and tap Save again.": "बुकिंग अभी पक्की नहीं हो सकी। कोई भुगतान नहीं हुआ। अपना कनेक्शन जाँचें और फिर से Save दबाएँ।",
"This transaction ID is already used for another booking. Please check the UTR on your receipt.": "यह ट्रांज़ैक्शन ID किसी और बुकिंग में पहले ही दर्ज है। कृपया अपनी रसीद पर UTR जाँच लें।",
"We could not save the payment details. Please check your connection and try again.": "भुगतान की जानकारी सहेजी नहीं जा सकी। कृपया अपना कनेक्शन जाँचें और फिर कोशिश करें।",
"That seat hold is no longer active. Choose seats again, or contact the school if you already paid.": "उन सीटों का होल्ड अब खत्म हो गया है। सीटें फिर से चुनें, या अगर भुगतान हो चुका है तो स्कूल से संपर्क करें।",
"Welcome back. We kept what you had typed so far.": "फिर से स्वागत है। आपने अब तक जो भरा था, वह सहेजा हुआ है।",
"The ticket types have changed, so please choose your section and seats again.": "टिकट की श्रेणियाँ बदल गई हैं, इसलिए कृपया अपना हिस्सा और सीटें फिर से चुनें।",
"Hosted by Delhi Public School, Varanasi": "आयोजक: दिल्ली पब्लिक स्कूल, वाराणसी",
"Rang-e-Bachpan: The Joy of Expression · 31 Jan 2027": "रंग-ए-बचपन: अभिव्यक्ति का आनंद · 31 जनवरी 2027",
"Payment details submitted, under verification": "भुगतान विवरण जमा हो गया, जाँच जारी है",
"Payment verified: your tickets are confirmed": "भुगतान की पुष्टि हो गई: आपके टिकट पक्के हैं",
"Please keep this card. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy. See you on 31 January!": "कृपया यह कार्ड रखें। अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें। 31 जनवरी को मिलते हैं!",
"We could not verify your payment": "आपके भुगतान की पुष्टि नहीं हो सकी",
"The show desk could not match your payment. Please contact the school with your reference.": "शो डेस्क आपका भुगतान नहीं मिला सका। कृपया अपने रेफ़रेंस के साथ स्कूल से संपर्क करें।",
"We will check your payment and confirm on WhatsApp. Please keep this card: take a screenshot and keep it with you. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy.": "हम आपका भुगतान जाँचकर WhatsApp पर पुष्टि करेंगे। कृपया यह कार्ड रखें: इसका स्क्रीनशॉट लेकर अपने पास रखें। अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें।",
"Ticket type": "टिकट की श्रेणी",
"Quantity": "संख्या",
"Amount paid": "भुगतान राशि",
"Booked by": "बुकिंग किसने की",
"Audience entry": "दर्शकों का प्रवेश",
"Show end time": "शो खत्म होने का समय",
"Make another booking": "एक और बुकिंग करें",
"Plan your visit": "अपनी यात्रा की योजना",
"Sigra, Varanasi. Indoor auditorium.": "सिगरा, वाराणसी। इनडोर ऑडिटोरियम।",
"Open in Google Maps": "Google Maps पर खोलें",
"Help": "मदद",
"Questions about tickets?": "टिकट से जुड़ा कोई सवाल?",
"Good to know": "जानने योग्य बातें",
"Questions": "सवाल",
"Is the show only for DPS families?": "क्या यह शो सिर्फ़ DPS परिवारों के लिए है?",
"No. The show is open to everyone: families and students from any school are welcome.": "नहीं। यह शो सभी के लिए खुला है: किसी भी स्कूल के परिवार और विद्यार्थी आ सकते हैं।",
"Is it suitable for children aged 8 to 12?": "क्या यह 8 से 12 साल के बच्चों के लिए ठीक है?",
"Does every person need a ticket?": "क्या हर व्यक्ति के लिए टिकट चाहिए?",
"Yes. One ticket admits one person, so please book one ticket for each person attending.": "हाँ। एक टिकट पर एक व्यक्ति आता है, इसलिए आने वाले हर व्यक्ति के लिए एक टिकट बुक करें।",
"What time does the show start and end?": "शो कितने बजे शुरू और खत्म होता है?",
"Can I come in after the show has started?": "क्या शो शुरू होने के बाद अंदर आ सकते हैं?",
"Is there any break in between?": "क्या बीच में कोई अंतराल है?",
"Yes, there is a 15-minute break between both plays.": "हाँ, दोनों नाटकों के बीच 15 मिनट का अंतराल है।",
"Do I have to pay extra for both plays?": "क्या दोनों नाटकों के लिए अलग से पैसे देने होंगे?",
"No, both plays are included in a single ticket.": "नहीं, एक ही टिकट में दोनों नाटक शामिल हैं।",
"Can I buy a ticket for just one play?": "क्या सिर्फ़ एक नाटक का टिकट मिल सकता है?",
"No, both plays are included in one ticket.": "नहीं, एक टिकट में दोनों नाटक शामिल हैं।",
"Is the venue indoors?": "क्या स्थान इनडोर है?",
"Yes. The show is in the indoor auditorium of Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi.": "हाँ। शो रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी के इनडोर ऑडिटोरियम में है।",
"Where can I park?": "गाड़ी कहाँ लगाएँ?",
"What do I show at the gate?": "गेट पर क्या दिखाना होगा?",
"Your confirmation card (a screenshot is fine) and your booking reference.": "आपका पुष्टि कार्ड (स्क्रीनशॉट भी चलेगा) और आपका बुकिंग रेफ़रेंस।",
"Can I get tickets on the spot?": "क्या वहीं पहुँचकर टिकट मिल सकते हैं?",
"Can I bring food and drinks?": "क्या खाने-पीने का सामान अंदर ले जा सकते हैं?",
"Food and drinks, including water, are strictly prohibited inside the auditorium.": "ऑडिटोरियम के अंदर खाने-पीने का सामान, पानी भी, ले जाना सख़्त मना है।",
"Is there any food stall available?": "क्या खाने के स्टॉल होंगे?",
"Yes, food stalls will be available outside.": "हाँ, बाहर खाने के स्टॉल होंगे।",
"Two plays, one evening. Seats are numbered, so book early to sit together.": "दो नाटक, एक शाम। सीटों पर नंबर हैं, इसलिए साथ बैठने के लिए जल्दी बुक करें।",
"Follow us:": "हमें फ़ॉलो करें:",
"School address": "स्कूल का पता",
"Village Vishokhar, near Amra Chauraha, Mohansarai–Chandauli Bypass Road, Lathiya, Varanasi, Uttar Pradesh 221011": "ग्राम विशोखर, अमरा चौराहा के पास, मोहनसराय–चंदौली बाईपास रोड, लठिया, वाराणसी, उत्तर प्रदेश 221011",
"Back to the school website": "स्कूल की वेबसाइट पर वापस जाएँ",
"Book tickets, from ₹599": "टिकट बुक करें, ₹599 से",
"Privacy notice": "गोपनीयता सूचना",
"Skip to the notice": "सूचना पर जाएँ",
"DPS Varanasi Rang-e-Bachpan: The Joy of Expression, back to tickets": "DPS वाराणसी रंग-ए-बचपन: अभिव्यक्ति का आनंद, टिकट पेज पर वापस",
"Privacy notice: Rang-e-Bachpan tickets": "गोपनीयता सूचना: रंग-ए-बचपन टिकट",
"Delhi Public School, Varanasi (\"the school\") runs this ticket page. The school decides why and how your details are used, and is the Data Fiduciary under India's Digital Personal Data Protection Act, 2023. This page explains it in plain words.": "यह टिकट पेज दिल्ली पब्लिक स्कूल, वाराणसी (\"स्कूल\") चलाता है। आपकी जानकारी किस लिए और कैसे इस्तेमाल होगी, यह स्कूल तय करता है, और भारत के डिजिटल पर्सनल डेटा प्रोटेक्शन एक्ट, 2023 के तहत स्कूल ही डेटा फ़िड्यूशरी है। यह पेज इसे आसान शब्दों में समझाता है।",
"What we collect and why": "हम क्या लेते हैं और क्यों",
"What": "क्या",
"Why": "क्यों",
"How long we keep it": "कब तक रखते हैं",
"Your booking: ticket type, quantity, seat numbers, name, mobile number, email (optional), whether you are a DPS parent and your child's class": "आपकी बुकिंग: टिकट की श्रेणी, संख्या, सीट नंबर, नाम, मोबाइल नंबर, ईमेल (वैकल्पिक), क्या आप DPS के अभिभावक हैं और आपके बच्चे की कक्षा",
"To issue your tickets, check your payment and contact you about this booking on WhatsApp or phone.": "आपके टिकट जारी करने, भुगतान जाँचने और इस बुकिंग के बारे में WhatsApp या फ़ोन पर आपसे संपर्क करने के लिए।",
"Same as your booking (deleted on 1 May 2027, or after 30 days if rejected).": "आपकी बुकिंग की तरह ही (1 मई 2027 को हटा दिया जाएगा, या अस्वीकार होने पर 30 दिन बाद)।",
"Your payment details: transaction ID (UTR), payment date and the link to your payment screenshot": "आपके भुगतान की जानकारी: ट्रांज़ैक्शन ID (UTR), भुगतान की तारीख़ और भुगतान के स्क्रीनशॉट का लिंक",
"So the show desk can match your payment in the school's bank or Jodo statement.": "ताकि शो डेस्क स्कूल के बैंक या Jodo स्टेटमेंट में आपका भुगतान मिला सके।",
"\"Save my progress\" (only if you tick it): what you have typed so far, the step you reached, your device type and the page you came from": "\"मेरी प्रगति सहेजें\" (केवल अगर आप टिक करें): अब तक भरी गई जानकारी, आप किस चरण तक पहुँचे, आपके डिवाइस का प्रकार और आप किस पेज से आए",
"So you can come back and finish later, and so we can see where people get stuck.": "ताकि आप बाद में लौटकर बुकिंग पूरी कर सकें, और हम देख सकें कि लोग कहाँ अटकते हैं।",
"\"The show desk may contact me\" (only if you tick it)": "\"शो डेस्क मुझसे संपर्क कर सकता है\" (केवल अगर आप टिक करें)",
"If you do not finish, a show desk volunteer may WhatsApp or call you to help. Without this tick, nobody contacts you about an unfinished booking.": "अगर आप बुकिंग पूरी नहीं करते, तो शो डेस्क का कोई स्वयंसेवक मदद के लिए आपको WhatsApp या फ़ोन कर सकता है। यह टिक न हो, तो अधूरी बुकिंग के बारे में आपसे कोई संपर्क नहीं करेगा।",
"Same as \"Save my progress\". Untick it at any time.": "\"मेरी प्रगति सहेजें\" की तरह ही। इसे कभी भी हटा सकते हैं।",
"Page-visit counts: a random visit number, which steps were reached, device type, the page you came from (no name, phone or email)": "पेज पर आने वालों की गिनती: एक बेतरतीब विज़िट नंबर, किन चरणों तक पहुँचे, डिवाइस का प्रकार, किस पेज से आए (नाम, फ़ोन या ईमेल नहीं)",
"To see how many people visit and where the page can be made easier.": "यह देखने के लिए कि कितने लोग आते हैं और पेज को कहाँ आसान बनाया जा सकता है।",
"Deleted after 90 days.": "90 दिन बाद हटा दिया जाता है।",
"We do not use advertising or third-party trackers on this page. We do not sell or share your details. They are visible only to the show desk team who sign in to the admin page. The data is stored with the school's database provider (Supabase) and the page is hosted on Vercel. Your own device also keeps a copy of what you typed, so a refresh does not lose it; clear your browser data to remove it.": "हम इस पेज पर विज्ञापन या किसी बाहरी कंपनी के ट्रैकर इस्तेमाल नहीं करते। हम आपकी जानकारी न बेचते हैं, न किसी के साथ साझा करते हैं। यह सिर्फ़ शो डेस्क टीम को दिखती है, जो एडमिन पेज में साइन इन करती है। डेटा स्कूल के डेटाबेस प्रदाता (Supabase) के पास रखा जाता है और पेज Vercel पर होस्ट है। आपका अपना डिवाइस भी आपकी भरी जानकारी की एक कॉपी रखता है, ताकि रीफ़्रेश करने पर वह न खोए; इसे हटाने के लिए अपने ब्राउज़र का डेटा साफ़ करें।",
"Payment is made on the school's Jodo payment page, which has its own privacy policy. We do not see your card or bank details.": "भुगतान स्कूल के Jodo भुगतान पेज पर होता है, जिसकी अपनी गोपनीयता नीति है। हमें आपके कार्ड या बैंक की जानकारी नहीं दिखती।",
"Contact": "संपर्क",
"This notice is a draft for the school's approval.": "यह सूचना स्कूल की मंज़ूरी के लिए एक मसौदा है।",
"Back to tickets": "टिकट पेज पर वापस",
"Delhi Public School Varanasi": "दिल्ली पब्लिक स्कूल वाराणसी",
"Rang-e-Bachpan: The Joy of Expression": "रंग-ए-बचपन: अभिव्यक्ति का आनंद",
"Reference": "रेफ़रेंस"
};       /* exact text node / attribute -> Hindi */
  var B = {
"Parking: Parking facility is available at Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi.": "<b>पार्किंग:</b> रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी में पार्किंग की सुविधा उपलब्ध है।",
"Late arrivals: No entry for late arrivals.": "<b>देर से आने पर:</b> देर से आने वालों को प्रवेश नहीं मिलेगा।",
"Helpline for show queries: Dr. Gautam Mishra, +91 93696 14744": "कार्यक्रम संबंधी प्रश्नों के लिए हेल्पलाइन: डॉ. गौतम मिश्रा, <a class=\"ms-tel\" href=\"tel:+919369614744\">+91 93696 14744</a>",
"Entry: the event runs from 4:00 PM to 8:00 PM. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy. No entry for late arrivals.": "<b>प्रवेश:</b> कार्यक्रम शाम 4:00 से रात 8:00 बजे तक चलेगा। अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें। देर से आने वालों को प्रवेश नहीं मिलेगा।",
"Timings: Sunday, 31 January 2027 · 4:00 PM to 8:00 PM": "<b>समय:</b> रविवार, 31 जनवरी 2027 · शाम 4:00 से रात 8:00 बजे तक",
"Getting to Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi": "<em>रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी</em> कैसे पहुँचें",
"When the River Calls (Ganga ki Pukar) by Aarambh students and Macbeth by students of Delhi Public School Varanasi. Every ticket covers both.": "आरंभ के विद्यार्थियों द्वारा <b>गंगा की पुकार (When the River Calls)</b> और दिल्ली पब्लिक स्कूल वाराणसी के विद्यार्थियों द्वारा <b>मैकबेथ</b>। हर टिकट में दोनों शामिल हैं।",
"An evening of live theatre for the whole family: Aarambh students perform When the River Calls, an original story of the Ganga, and students of Delhi Public School Varanasi perform Shakespeare's Macbeth. Everyone is welcome, whichever school your children go to.": "पूरे परिवार के लिए रंगमंच की एक यादगार शाम। आरंभ के विद्यार्थी गंगा की अपनी कहानी <strong>गंगा की पुकार (When the River Calls)</strong> पेश करेंगे, और दिल्ली पब्लिक स्कूल वाराणसी के विद्यार्थी शेक्सपियर का <strong>मैकबेथ</strong>। <strong>सभी का स्वागत है</strong>, आपके बच्चे किसी भी स्कूल में पढ़ते हों।",
"When the River Calls (Ganga ki Pukar), an original story of the river Ganga, and Macbeth, an adaptation of Shakespeare's play. Aarambh students perform When the River Calls, and students of Delhi Public School Varanasi perform Macbeth. Both are included in every ticket.": "<b>गंगा की पुकार (When the River Calls)</b>, गंगा नदी पर बनी एक मौलिक कहानी, और <b>मैकबेथ</b>, शेक्सपियर के नाटक का रूपांतरण। गंगा की पुकार आरंभ के विद्यार्थी पेश करते हैं, और मैकबेथ दिल्ली पब्लिक स्कूल वाराणसी के विद्यार्थी। हर टिकट में दोनों शामिल हैं।",
"Tickets at the venue: Tickets are best booked online. Tickets will also be sold at the ticket counter at the venue on 31 January from 3 PM, subject to availability. Counter payments are by UPI only, at the same prices: Diamond ₹999, Gold ₹599.": "<b>स्थान पर टिकट:</b> टिकट ऑनलाइन बुक करना सबसे अच्छा है। 31 जनवरी को दोपहर 3 बजे से, सीटें उपलब्ध होने पर, स्थान पर बने टिकट काउंटर पर भी टिकट मिलेंगे। काउंटर पर भुगतान केवल UPI से होगा, और कीमतें वही रहेंगी: डायमंड ₹999, गोल्ड ₹599।",
"Registration desk: If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy.": "<b>रजिस्ट्रेशन डेस्क:</b> अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें।",
"The event runs from 4:00 PM to 8:00 PM.": "कार्यक्रम <b>शाम 4:00 से रात 8:00 बजे तक</b> चलेगा।",
"Entry: the event runs from 4:00 PM to 8:00 PM. If you booked online, go to the registration desk, where our team will verify your details against its list of online bookings. Please keep your booking ID and the name and mobile number used for booking handy.": "<b>प्रवेश:</b> कार्यक्रम शाम 4:00 से रात 8:00 बजे तक चलेगा। अगर आपने ऑनलाइन बुकिंग की है, तो रजिस्ट्रेशन डेस्क पर जाएँ। वहाँ हमारी टीम ऑनलाइन बुकिंग की सूची से आपका विवरण मिलाकर पुष्टि करेगी। कृपया अपनी बुकिंग आईडी और बुकिंग के समय दिया गया नाम और मोबाइल नंबर तैयार रखें।",
"Date: Sunday, 31 January 2027. The event runs from 4:00 PM to 8:00 PM.": "<b>तारीख़:</b> रविवार, 31 जनवरी 2027। कार्यक्रम शाम 4:00 से रात 8:00 बजे तक चलेगा।",
"Valid for one evening only: Sunday, 31 January 2027, 4:00 PM to 8:00 PM, at Rudraksh International Cooperation & Convention Centre, Sigra, Varanasi.": "<b>सिर्फ़ एक शाम के लिए मान्य:</b> रविवार, 31 जनवरी 2027, शाम 4:00 से रात 8:00 बजे तक, रुद्राक्ष इंटरनेशनल कोऑपरेशन एंड कन्वेंशन सेंटर, सिगरा, वाराणसी।",
"Rang-e-Bachpan": "रंग-ए-<em>बचपन</em>",
"When the River Calls": "गंगा की <em>पुकार</em>",
"Two Plays, One Evening": "दो नाटक, <em>एक</em> शाम",
"Two plays, one stage.": "दो नाटक, <em>एक</em> मंच।",
"When the River Calls (Ganga ki Pukar) by Aarambh students and Macbeth by main-school learners. Every ticket covers both.": "आरंभ के विद्यार्थियों द्वारा <b>गंगा की पुकार (When the River Calls)</b> और मेन-स्कूल के विद्यार्थियों द्वारा <b>मैकबेथ</b>। हर टिकट में दोनों शामिल हैं।",
"How the evening unfolds": "शाम का <em>कार्यक्रम</em>",
"1 ticket = 1 person. Both plays included.": "1 टिकट = 1 व्यक्ति। <em>दोनों नाटक शामिल।</em>",

"Rang-e-Bachpan:": "रंग-ए-बचपन<span class=\"v2-colon\">:</span>",
"An evening of live theatre for the whole family: Aarambh students perform When the River Calls, an original story of the Ganga, and main-school learners perform Shakespeare's Macbeth. Everyone is welcome, whichever school your children go to.": "पूरे परिवार के लिए रंगमंच की एक यादगार शाम। आरंभ के विद्यार्थी गंगा की अपनी कहानी <strong>गंगा की पुकार (When the River Calls)</strong> पेश करेंगे, और मेन स्कूल के विद्यार्थी शेक्सपियर का <strong>मैकबेथ</strong>। <strong>सभी का स्वागत है</strong>, आपके बच्चे किसी भी स्कूल में पढ़ते हों।",
"An evening outthe whole familywill remember": "एक ऐसी शाम,<br>जिसे पूरा परिवार<br><em>याद रखेगा</em>",
"When the River Calls (Ganga ki Pukar), an original story of the river Ganga, and Macbeth, an adaptation of Shakespeare's play. Aarambh students perform When the River Calls, and main-school learners of DPS Varanasi perform Macbeth. Both are included in every ticket.": "<b>गंगा की पुकार (When the River Calls)</b>, गंगा नदी पर बनी एक मौलिक कहानी, और <b>मैकबेथ</b>, शेक्सपियर के नाटक का रूपांतरण। गंगा की पुकार आरंभ के विद्यार्थी पेश करते हैं, और मैकबेथ DPS वाराणसी के मेन स्कूल के विद्यार्थी। हर टिकट में दोनों शामिल हैं।",
"Two productions, one evening": "दो प्रस्तुतियाँ, <em>एक शाम</em>",
"An adaptation of William Shakespeare's Macbeth": "विलियम शेक्सपियर के <i>मैकबेथ</i> का रूपांतरण",
"Sunday, 31 January 2027": "रविवार, <em>31 जनवरी 2027</em>",
"Our guests of honour": "हमारे <em>सम्मानित</em> अतिथि",
"1 ticket = 1 person.Both plays included.": "1 टिकट = 1 व्यक्ति।<br><em>दोनों नाटक शामिल।</em>",
"Booking your tickets. Tickets are best booked online. Tickets will also be sold at the ticket counter at the venue on 31 January from 3 PM, subject to availability. Counter payments are by UPI only, at the same prices: Diamond ₹999, Gold ₹599.": "<b>टिकट बुक करना।</b> टिकट ऑनलाइन बुक करना सबसे अच्छा है। 31 जनवरी को दोपहर 3 बजे से, सीटें उपलब्ध होने पर, स्थान पर बने टिकट काउंटर पर भी टिकट मिलेंगे। काउंटर पर भुगतान केवल UPI से होगा, और कीमतें वही रहेंगी: डायमंड ₹999, गोल्ड ₹599।",
"One ticket admits one person. Book one ticket for every person who will attend. Up to 10 tickets per booking.": "<b>एक टिकट पर एक व्यक्ति।</b> आने वाले हर व्यक्ति के लिए एक टिकट बुक करें। एक बुकिंग में अधिकतम 10 टिकट।",
"Both plays are included. There are no separate tickets for one play.": "<b>दोनों नाटक शामिल हैं।</b> किसी एक नाटक का अलग टिकट नहीं है।",
"Confirmation: your booking is confirmed once the school has checked your payment. We confirm on WhatsApp.": "<b>पुष्टि:</b> स्कूल द्वारा आपका भुगतान जाँचने के बाद ही बुकिंग पक्की होती है। हम WhatsApp पर पुष्टि करते हैं।",
"Seating: seats are numbered. Please sit in the seats shown on your booking.": "<b>बैठने की व्यवस्था:</b> सीटों पर नंबर हैं। कृपया अपनी बुकिंग में दी गई सीटों पर ही बैठें।",
"Inside the auditorium: food and drinks, including water, are not allowed. Food stalls are outside.": "<b>ऑडिटोरियम के अंदर:</b> खाने-पीने का सामान, पानी भी, ले जाना मना है। खाने के स्टॉल बाहर हैं।",
"At the venue: Tickets are best booked online. Tickets will also be sold at the ticket counter at the venue on 31 January from 3 PM, subject to availability. Counter payments are by UPI only, at the same prices: Diamond ₹999, Gold ₹599.": "<b>स्थान पर:</b> टिकट ऑनलाइन बुक करना सबसे अच्छा है। 31 जनवरी को दोपहर 3 बजे से, सीटें उपलब्ध होने पर, स्थान पर बने टिकट काउंटर पर भी टिकट मिलेंगे। काउंटर पर भुगतान केवल UPI से होगा, और कीमतें वही रहेंगी: डायमंड ₹999, गोल्ड ₹599।",
"Pick your section, choose your numbered seats and pay on the school's Jodo page. Remember: one ticket admits one person.": "अपना हिस्सा चुनें, नंबर वाली सीटें चुनें और स्कूल के Jodo पेज पर भुगतान करें। <b>याद रखें: एक टिकट पर एक व्यक्ति।</b>",
"Save my progress, so I can come back and finish later. Optional. Kept for 30 days, then deleted.": "मेरी प्रगति सहेजें, ताकि मैं बाद में लौटकर बुकिंग पूरी कर सकूँ। <small>वैकल्पिक। 30 दिन तक रखी जाएगी, फिर हटा दी जाएगी।</small>",
"If I do not finish, the show desk may WhatsApp or call me to help. Optional. Works only with \"save my progress\".": "अगर मैं बुकिंग पूरी न करूँ, तो शो डेस्क मदद के लिए मुझे WhatsApp या फ़ोन कर सकता है। <small>वैकल्पिक। यह केवल \"मेरी प्रगति सहेजें\" के साथ ही काम करता है।</small>",
"Full name *": "पूरा नाम <i>*</i>",
"Mobile number (WhatsApp) *": "मोबाइल नंबर (WhatsApp) <i>*</i>",
"Email (optional)": "ईमेल <small>(वैकल्पिक)</small>",
"Are you a parent of a DPS student? *": "क्या आप DPS के विद्यार्थी के अभिभावक हैं? <i>*</i>",
"Your child's class *": "आपके बच्चे की कक्षा <i>*</i>",
"I have read the privacy notice. I agree that the school keeps these details to issue and check my tickets. *": "मैंने <a href=\"privacy.html\" target=\"_blank\" rel=\"noopener\">गोपनीयता सूचना</a> पढ़ ली है। मैं सहमत हूँ कि स्कूल मेरे टिकट जारी करने और जाँचने के लिए यह जानकारी रखे। <i>*</i>",
"Payment pending: your seats are not confirmed until you pay and submit the details below.": "<span class=\"dot\"></span> भुगतान बाकी: जब तक आप भुगतान करके नीचे दी जानकारी नहीं भेजते, आपकी सीटें पक्की नहीं हैं।",
"Pay ₹0 now": "<span id=\"pay-amt\">₹0</span> का भुगतान करें",
"Transaction ID / UTR *": "ट्रांज़ैक्शन ID / UTR <i>*</i>",
"Payment date *": "भुगतान की तारीख़ <i>*</i>",
"Link to your payment screenshot *": "भुगतान के स्क्रीनशॉट का लिंक <i>*</i>",
"Your details are used only for this event's tickets and are not shared. Unpaid bookings that haven’t opened checkout are deleted after 72 hours. If checkout was opened, the school checks payment status before releasing the seats. Privacy notice and how long we keep data": "आपकी जानकारी केवल इस कार्यक्रम के टिकट के लिए इस्तेमाल होती है और किसी के साथ साझा नहीं की जाती। जिन बुकिंग का भुगतान नहीं हुआ और जिनमें चेकआउट नहीं खुला, वे 72 घंटे बाद हटा दी जाती हैं। अगर चेकआउट खुला था, तो सीटें छोड़ने से पहले स्कूल भुगतान की स्थिति जाँचता है। <a class=\"plink\" href=\"privacy.html\">गोपनीयता सूचना और डेटा कब तक रखा जाता है</a>",
"Reference": "रेफ़रेंस <b id=\"done-ref\"></b>",
"Getting to Rudraksh": "<em>रुद्राक्ष</em> कैसे पहुँचें",
"Call the school office on +91 89295 91954.": "स्कूल कार्यालय को <a class=\"v2-tel\" href=\"tel:+918929591954\">+91 89295 91954</a> पर फ़ोन करें।",
"Tickets: Diamond ₹999 · Gold ₹599 per person. One ticket admits one person and covers both plays.": "<b>टिकट:</b> डायमंड ₹999 · गोल्ड ₹599 प्रति व्यक्ति। एक टिकट पर एक व्यक्ति, और दोनों नाटक शामिल।",
"Who can come: everyone. You do not need to be connected to DPS Varanasi.": "<b>कौन आ सकता है:</b> सभी। DPS वाराणसी से जुड़ा होना ज़रूरी नहीं है।",
"Payment: online through the school's Jodo page, or by UPI only for tickets bought at the venue counter. Online bookings are confirmed once the school has checked your payment.": "<b>भुगतान:</b> ऑनलाइन, स्कूल के Jodo पेज पर; या स्थान पर बने टिकट काउंटर से टिकट खरीदने पर केवल UPI से। स्कूल द्वारा भुगतान जाँचने के बाद ही ऑनलाइन बुकिंग पक्की होती है।",
"Frequently asked questions": "अक्सर पूछे जाने वाले <em>सवाल</em>",
"Anything else? Call the school office on +91 89295 91954.": "कुछ और पूछना है? स्कूल कार्यालय को <a class=\"v2-tel\" href=\"tel:+918929591954\">+91 89295 91954</a> पर फ़ोन करें।",
"Rang-e-Bachpan: The Joy of Expression": "रंग-ए-बचपन: <em>अभिव्यक्ति का आनंद</em>",
"Rang-e-Bachpan: The Joy of Expression is hosted by Delhi Public School, Varanasi.": "<b>रंग-ए-बचपन: अभिव्यक्ति का आनंद</b> का आयोजन दिल्ली पब्लिक स्कूल, वाराणसी करता है।",
"Follow us: Facebook · Instagram · YouTube · LinkedIn": "हमें फ़ॉलो करें: <a href=\"https://www.facebook.com/officialdpsvaranasi\" rel=\"noopener\" target=\"_blank\">Facebook</a> · <a href=\"https://www.instagram.com/dps_vns/\" rel=\"noopener\" target=\"_blank\">Instagram</a> · <a href=\"https://www.youtube.com/@DelhiPublicSchoolVaranasi-9\" rel=\"noopener\" target=\"_blank\">YouTube</a> · <a href=\"https://www.linkedin.com/company/dpsvaranasi/\" rel=\"noopener\" target=\"_blank\">LinkedIn</a>",
"Phone: +91 89295 91954": "फ़ोन: <a class=\"v2-tel\" href=\"tel:+918929591954\">+91 89295 91954</a>",
"© 2026 Delhi Public School, Varanasi · Privacy notice": "© <span id=\"y\">2026</span> दिल्ली पब्लिक स्कूल, वाराणसी · <a href=\"privacy.html\">गोपनीयता सूचना</a>",
"If you do not open checkout or submit payment details: deleted 72 hours after you book. If you open checkout and payment status is unknown, the school checks for a payment before releasing the seats. If your payment is rejected: deleted 30 days after the rejection. Otherwise: deleted on 1 May 2027 (90 days after the show on 31 January 2027).": "अगर आप चेकआउट नहीं खोलते या भुगतान की जानकारी नहीं भेजते: <b>बुकिंग के 72 घंटे बाद हटा दिया जाता है</b>। अगर आपने चेकआउट खोला और भुगतान की स्थिति पता नहीं है, तो सीटें छोड़ने से पहले स्कूल भुगतान की जाँच करता है। अगर आपका भुगतान अस्वीकार होता है: अस्वीकार होने के 30 दिन बाद हटा दिया जाता है। बाकी मामलों में: <b>1 मई 2027 को हटा दिया जाता है</b> (31 जनवरी 2027 के शो के 90 दिन बाद)।",
"Deleted 30 days after your last activity, or straight away if you untick the box.": "<b>आपकी आख़िरी गतिविधि के 30 दिन बाद हटा दिया जाता है</b>, या बॉक्स से टिक हटाने पर तुरंत।",
"Saving progress and follow-up are optional. You can book without ticking either.": "<b>प्रगति सहेजना और संपर्क की अनुमति, दोनों वैकल्पिक हैं।</b> आप इनमें से किसी पर टिक किए बिना भी बुक कर सकते हैं।",
"Withdraw: untick \"Save my progress\" on the booking page and your saved draft is deleted.": "<b>वापस लेना:</b> बुकिंग पेज पर \"मेरी प्रगति सहेजें\" से टिक हटा दें, आपकी सहेजी गई जानकारी हट जाएगी।",
"See, correct or erase your details: contact the school (below) and quote your booking reference (it starts with SHW-). The show desk can erase a booking, with its saved progress and visit counts, on request. If you ask to erase a booking that is already verified, your ticket will no longer be valid.": "<b>अपनी जानकारी देखना, सुधारना या हटाना:</b> स्कूल से संपर्क करें (नीचे देखें) और अपना बुकिंग रेफ़रेंस बताएँ (यह SHW- से शुरू होता है)। कहने पर शो डेस्क किसी बुकिंग को, उसकी सहेजी प्रगति और विज़िट गिनती समेत, हटा सकता है। अगर आप ऐसी बुकिंग हटाने को कहें जिसकी पुष्टि हो चुकी है, तो आपका टिकट मान्य नहीं रहेगा।",
"Complaints: write to the school first. If you are not satisfied you may complain to the Data Protection Board of India.": "<b>शिकायत:</b> पहले स्कूल को लिखें। संतुष्ट न होने पर आप भारतीय डेटा संरक्षण बोर्ड (Data Protection Board of India) से शिकायत कर सकते हैं।",
"Delhi Public School, Varanasi: info@dpsvaranasi.com (subject \"Rang-e-Bachpan privacy\") or +91 89295 91954. We aim to reply within 30 days.": "दिल्ली पब्लिक स्कूल, वाराणसी: <a class=\"plink\" href=\"mailto:info@dpsvaranasi.com\">info@dpsvaranasi.com</a> (विषय \"Rang-e-Bachpan privacy\") या <a class=\"plink\" href=\"tel:+918929591954\">+91 89295 91954</a>। हम 30 दिनों के अंदर जवाब देने की कोशिश करते हैं।",
"© 2026 Delhi Public School, Varanasi": "© <span id=\"y\">2026</span> दिल्ली पब्लिक स्कूल, वाराणसी"
};     /* normalised text of a mixed-markup element -> Hindi inner HTML */
  var TITLE = {"show": "रंग-ए-बचपन: अभिव्यक्ति का आनंद · 31 जनवरी 2027 · टिकट · वाराणसी", "privacy": "गोपनीयता सूचना · रंग-ए-बचपन: अभिव्यक्ति का आनंद · DPS वाराणसी"};

  function norm(s) { return s.replace(/\s+/g, " ").trim(); }

  /* Strings built by the booking script with numbers or references inside. */
  var P = [
    [/^Step (\d+) of 3$/, function (m) { return "चरण " + m[1] + " / 3"; }],
    [/^Step (\d+) of 3: (.+)$/, function (m) { return "चरण " + m[1] + " / 3: " + tr(m[2]); }],
    [/^Pay (₹[\d,]+) now$/, function (m) { return m[1] + " का भुगतान करें"; }],
    [/^(\d+) of (\d+) seats · (₹[\d,]+)$/, function (m) { return m[2] + " में से " + m[1] + " सीट चुनी गई · " + m[3]; }],
    [/^(\d+) available$/, function (m) { return m[1] + " सीटें खाली"; }],
    [/^(\d+) × (Diamond|Gold) \((₹[\d,]+) each\)$/, function (m) { return m[1] + " × " + tr(m[2]) + " (" + m[3] + " प्रति टिकट)"; }],
    [/^(\d+) × (Diamond|Gold)$/, function (m) { return m[1] + " × " + tr(m[2]); }],
    [/^Choose numbered seats · (Diamond|Gold)$/, function (m) { return "सीट नंबर चुनें · " + tr(m[1]); }],
    [/^Select exactly (\d+) available seats? before continuing\.$/, function (m) { return "आगे बढ़ने से पहले ठीक " + m[1] + " खाली सीट" + (m[1] === "1" ? "" : "ें") + " चुनें।"; }],
    [/^Check the available seats and pick (\d+) before continuing\.$/, function (m) { return "खाली सीटें देखकर " + m[1] + " सीटें चुनें, फिर आगे बढ़ें।"; }],
    [/^Selected: (.+)\.$/, function (m) { return "चुनी गई सीटें: " + m[1] + "।"; }],
    [/^(.+) Selected: (.+)\.$/, function (m) { return tr(m[1]) + " चुनी गई सीटें: " + m[2] + "।"; }],
    [/^(.+) No seats selected\.$/, function (m) { return tr(m[1]) + " अभी कोई सीट नहीं चुनी गई।"; }],
    [/^Found (\d+) together\.$/, function (m) { return "साथ-साथ " + m[1] + " सीटें मिल गईं।"; }],
    [/^No block has (\d+) available seats together in this tier\.$/, function (m) { return "इस श्रेणी में कहीं भी साथ-साथ " + m[1] + " खाली सीटें नहीं हैं।"; }],
    [/^Seat block (\d+)$/, function (m) { return "सीट ब्लॉक " + m[1]; }],
    [/^Seat (\S+), unavailable$/, function (m) { return "सीट " + m[1] + ", उपलब्ध नहीं"; }],
    [/^Seat (\S+)$/, function (m) { return "सीट " + m[1]; }],
    [/^From (.+)$/, function (m) { return m[1].replace("3:30 PM", "दोपहर 3:30 बजे").replace("3:00 PM", "दोपहर 3:00 बजे").replace("3 PM", "दोपहर 3 बजे").replace(/(\d{1,2}:\d\d) PM/, "शाम $1 बजे") + " से"; }],
    [/^(.+) \(programme begins\)$/, function (m) { return m[1].replace(/(\d{1,2}:\d\d) PM/, "शाम $1 बजे") + " (कार्यक्रम शुरू)"; }],
    [/^Your earlier booking (\S*) was not paid within 72 hours, so the school released it\. Your details are still here: check them and press "Save booking" to book again\.$/, function (m) { return "आपकी पिछली बुकिंग " + m[1] + " का भुगतान 72 घंटे में नहीं हुआ, इसलिए स्कूल ने वह सीटें छोड़ दीं। आपकी जानकारी यहीं है: जाँच लें और दोबारा बुक करने के लिए \"Save booking\" दबाएँ।"; }],
    [/^Welcome back\. Your booking (\S+) \((\d+) × (Diamond|Gold), (₹[\d,]+)\) is saved, but payment is not done yet\. Your seats are confirmed only after you pay and submit the details\.$/, function (m) { return "फिर से स्वागत है। आपकी बुकिंग " + m[1] + " (" + m[2] + " × " + tr(m[3]) + ", " + m[4] + ") सुरक्षित है, पर भुगतान अभी बाकी है। भुगतान करके नीचे जानकारी भरने के बाद ही आपकी सीटें पक्की होंगी।"; }],
    [/^Start a new booking\? Your saved booking (\S+) stays with the school as Payment pending\.$/, function (m) { return "नई बुकिंग शुरू करें? आपकी सहेजी गई बुकिंग " + m[1] + " स्कूल के पास \"भुगतान बाकी\" के रूप में रहेगी।"; }],
    [/^That transaction ID \(UTR\) is already used for another booking\. Check it against your payment receipt\. If it is correct, please contact the school with your reference (\S+)\.$/, function (m) { return "यह ट्रांज़ैक्शन ID (UTR) किसी और बुकिंग में पहले ही दर्ज है। इसे अपनी भुगतान रसीद से मिलाएँ। अगर यह सही है, तो अपने रेफ़रेंस " + m[1] + " के साथ स्कूल से संपर्क करें।"; }],
    [/^We could not match this booking on this device\. Please call the school with your reference (\S+)\.$/, function (m) { return "इस डिवाइस पर यह बुकिंग नहीं मिल सकी। कृपया अपने रेफ़रेंस " + m[1] + " के साथ स्कूल को फ़ोन करें।"; }],
    [/^Countdown to the start of the programme: (\d+) days, (\d+) hours, (\d+) minutes$/, function (m) { return "कार्यक्रम शुरू होने में: " + m[1] + " दिन, " + m[2] + " घंटे, " + m[3] + " मिनट"; }]
  ];
  function tr(s) {
    var k = norm(s);
    if (!k) return null;
    if (Object.prototype.hasOwnProperty.call(T, k)) return T[k];
    for (var i = 0; i < P.length; i++) { var m = k.match(P[i][0]); if (m) return P[i][1](m); }
    return null;
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1 };
  var INLINE = { STRONG: 1, B: 1, EM: 1, I: 1, A: 1, SPAN: 1, SMALL: 1, BR: 1, U: 1 };
  var ATTRS = ["aria-label", "placeholder", "alt", "title", "data-label"];
  var origText = new WeakMap(), lastText = new WeakMap();
  var origBlock = new WeakMap();
  var origAttr = new WeakMap();

  function isBlock(el) {
    var hasText = false, hasElem = false;
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 && c.nodeValue.trim()) hasText = true;
      else if (c.nodeType === 1) { if (!INLINE[c.tagName]) return false; hasElem = true; }
    }
    return hasText && hasElem;
  }

  var CD = { D: "दिन", H: "घंटे", M: "मिनट", S: "सेकंड" };
  function translateText(n) {
    var v = n.nodeValue;
    var pe = n.parentElement;
    if (pe && pe.closest && pe.closest(".ka-hi")) return; /* Hindi key art keeps its own bilingual wording */
    if (pe && pe.tagName === "I" && pe.parentElement && pe.parentElement.classList.contains("cd-box")) {
      var u = CD[norm(v)];
      if (u) { if (!origText.has(n)) origText.set(n, v); n.nodeValue = u; lastText.set(n, u); }
      return;
    }
    if (lastText.has(n) && lastText.get(n) === v) return; /* already our Hindi */
    var t = tr(v);
    if (t === null) { if (origText.has(n) && /[\u0900-\u097F]/.test(v) === false) origText.delete(n); return; }
    if (!origText.has(n)) origText.set(n, v);
    var lead = v.match(/^\s*/)[0], tail = v.match(/\s*$/)[0];
    var nv = lead + t + tail;
    n.nodeValue = nv; lastText.set(n, nv);
  }

  function translateAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      var v = el.getAttribute(a), t = tr(v);
      if (t === null) continue;
      var store = origAttr.get(el) || {};
      if (!(a in store)) { store[a] = v; origAttr.set(el, store); }
      el.setAttribute(a, t);
    }
  }

  function walk(el) {
    if (SKIP[el.tagName]) return;
    translateAttrs(el);
    if (el !== document.body && isBlock(el)) {
      var key = norm(el.textContent);
      if (Object.prototype.hasOwnProperty.call(B, key)) {
        if (!origBlock.has(el)) origBlock.set(el, el.innerHTML);
        el.innerHTML = B[key];
        /* attributes inside the replaced markup (e.g. links) */
        var inner = el.querySelectorAll("*");
        for (var j = 0; j < inner.length; j++) translateAttrs(inner[j]);
        return;
      }
    }
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) translateText(c);
      else if (c.nodeType === 1) walk(c);
    }
  }

  var observer = null;
  function applyHindi() {
    if (observer) observer.disconnect();
    walk(document.body);
    if (TITLE[page]) document.title = TITLE[page];
    watch();
  }
  function watch() {
    if (!observer) observer = new MutationObserver(function (list) {
      observer.disconnect();
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === "characterData") translateText(m.target);
        else if (m.type === "attributes") translateAttrs(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) {
          var n = m.addedNodes[j];
          if (n.nodeType === 3) translateText(n);
          else if (n.nodeType === 1) walk(n);
        }
      }
      watch();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  if (lang === "hi") {
    applyHindi();
    var nc = window.confirm;
    window.confirm = function (msg) { var t = typeof msg === "string" ? tr(msg) : null; return nc.call(window, t === null ? msg : t); };
  }

  /* ---------- switch ---------- */
  function urlFor(l) {
    var u = new URL(location.href);
    u.searchParams.set("lang", l);
    return u.pathname + u.search + u.hash;
  }
  function setLang(l) {
    if (l === lang) return;
    save(l);
    location.assign(urlFor(l));
  }
  function syncLinks() {
    /* Keep the chosen language when moving between the show page and the privacy notice. */
    var links = document.querySelectorAll('a[href^="privacy.html"], a[href^="./"], a[href^="./#book"]');
    for (var i = 0; i < links.length; i++) {
      var h = links[i].getAttribute("href");
      if (!/^(privacy\.html|\.\/)/.test(h)) continue;
      var parts = h.split("#"), base = parts[0].split("?")[0];
      links[i].setAttribute("href", base + "?lang=" + lang + (parts[1] ? "#" + parts[1] : ""));
    }
  }
  function wire() {
    var box = document.querySelector(".lang-switch");
    if (box) {
      var btns = box.querySelectorAll("button[data-lang]");
      for (var i = 0; i < btns.length; i++) (function (b) {
        var l = b.getAttribute("data-lang");
        b.setAttribute("aria-pressed", l === lang ? "true" : "false");
        b.addEventListener("click", function () { setLang(l); });
      })(btns[i]);
    }
    syncLinks();
    document.documentElement.classList.add("lang-ready");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();

  window.DPS_SHOW_LANG = lang;
})();
