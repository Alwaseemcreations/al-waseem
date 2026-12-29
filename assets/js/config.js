
/* =====================================================================
   DATA / CONFIG — edit these values
   ===================================================================== */
const CONFIG = {
  business: "AL WASEEM GLOBAL SOLUTIONS",
  whatsapp: { ng: "2348149945127", eg: "201279994345" },  // digits only, with country code
  defaultLine: "ng",                                          // "ng" or "eg"
  ga4Id: ""                                                   // e.g. "G-XXXXXXXXXX"; empty = no analytics
};

/* Airports for the flight search: [code, city, country] */
const AIRPORTS = [
  ["LOS","Lagos","Nigeria"],["ABV","Abuja","Nigeria"],["KAN","Kano","Nigeria"],["PHC","Port Harcourt","Nigeria"],
  ["ENU","Enugu","Nigeria"],["KAD","Kaduna","Nigeria"],["IBA","Ibadan","Nigeria"],["ILR","Ilorin","Nigeria"],
  ["SKO","Sokoto","Nigeria"],["YOL","Yola","Nigeria"],["MIU","Maiduguri","Nigeria"],["QOW","Owerri","Nigeria"],
  ["BNI","Benin City","Nigeria"],["CBQ","Calabar","Nigeria"],["QUO","Uyo","Nigeria"],["JOS","Jos","Nigeria"],
  ["ABB","Asaba","Nigeria"],["AKR","Akure","Nigeria"],["GMO","Gombe","Nigeria"],
  ["CAI","Cairo","Egypt"],["SPX","Giza (Sphinx)","Egypt"],["HBE","Alexandria","Egypt"],["HRG","Hurghada","Egypt"],
  ["SSH","Sharm El Sheikh","Egypt"],["LXR","Luxor","Egypt"],["ASW","Aswan","Egypt"],
  ["JED","Jeddah","Saudi Arabia"],["MED","Madinah","Saudi Arabia"],["RUH","Riyadh","Saudi Arabia"],
  ["DXB","Dubai","UAE"],["DOH","Doha","Qatar"],["IST","Istanbul","Türkiye"],["AMM","Amman","Jordan"],
  ["ADD","Addis Ababa","Ethiopia"],["NBO","Nairobi","Kenya"],["ACC","Accra","Ghana"],["DKR","Dakar","Senegal"],
  ["ABJ","Abidjan","Côte d’Ivoire"],["COO","Cotonou","Benin"],["LFW","Lomé","Togo"],["NIM","Niamey","Niger"],
  ["NDJ","N’Djamena","Chad"],["DLA","Douala","Cameroon"],["KRT","Khartoum","Sudan"],["CMN","Casablanca","Morocco"],
  ["TUN","Tunis","Tunisia"],["JNB","Johannesburg","South Africa"],
  ["LHR","London","United Kingdom"],["CDG","Paris","France"],["FRA","Frankfurt","Germany"],["AMS","Amsterdam","Netherlands"],
  ["JFK","New York","United States"],["IAD","Washington","United States"],["YYZ","Toronto","Canada"],
  ["KUL","Kuala Lumpur","Malaysia"],["CAN","Guangzhou","China"],["DEL","Delhi","India"]
];
/* Popular routes shown in the Flights section: [from, to] */
const ROUTES = [["LOS","CAI"],["ABV","CAI"],["KAN","CAI"],["LOS","ABV"],["ABV","LOS"],["LOS","DXB"],["LOS","LHR"],["ABV","IST"]];

/* Universities for the explorer: [name, city, type, official website] */
const UNIS = [
  ["Al-Azhar University","Cairo","Al-Azhar","https://www.azhar.edu.eg/"],
  ["Cairo University","Giza","Public","https://cu.edu.eg/"],
  ["Ain Shams University","Cairo","Public","https://www.asu.edu.eg/"],
  ["Alexandria University","Alexandria","Public","https://alexu.edu.eg/"],
  ["Helwan University","Cairo","Public","https://www.helwan.edu.eg/"],
  ["Mansoura University","Mansoura","Public","https://www.mans.edu.eg/"],
  ["Assiut University","Assiut","Public","https://www.aun.edu.eg/"],
  ["Zagazig University","Zagazig","Public","https://www.zu.edu.eg/"],
  ["Tanta University","Tanta","Public","https://tanta.edu.eg/"],
  ["Benha University","Benha","Public","https://bu.edu.eg/"],
  ["The American University in Cairo","New Cairo","Private","https://www.aucegypt.edu/"],
  ["The British University in Egypt","El Shorouk","Private","https://www.bue.edu.eg/"],
  ["German University in Cairo","New Cairo","Private","https://www.guc.edu.eg/"]
];

/* Chat widget topics: [label, message] */
const TOPICS = [
  ["Egypt visa","I would like help with an Egypt visa."],
  ["Flight booking","I would like to book a flight."],
  ["Study in Egypt","I would like to study in Egypt."],
  ["Egypt tour package","I would like a quote for an Egypt tour package."],
  ["Hotel reservation","I would like to reserve a hotel."],
  ["Airport transfer","I would like to book an airport pickup or transfer in Egypt."],
  ["Something else","I have a question."]
];

/* Egypt tour packages. Edit names, descriptions and inclusions freely.
   price: leave "" to show "Price on request"; only enter a price once it is confirmed. */
const PACKAGES = [
  { name: "Standard", about: "Comfortable essentials for your Egypt trip", price: "",
    items: ["Basic accommodation arrangements", "Flight ticket arrangements", "Visa assistance", "Basic travel guidance"] },
  { name: "Premium", about: "More comfort and more to see", price: "",
    items: ["Better accommodation options", "Flight ticket arrangements", "Visa assistance", "Additional sightseeing arrangements", "Enhanced travel support"] },
  { name: "VIP", about: "Personalised from start to finish", price: "",
    items: ["Premium accommodation", "Flight ticket arrangements", "Visa assistance", "Private or personalised tour arrangements", "Priority travel assistance", "Additional personalised services"] }
];

/* ---------------------------------------------------------------------
   SERVICE FORMS
   Each form: title, intro, ask (first line of the WhatsApp message), submit (button text),
   groups of fields. A field's k is both its label and its label in the WhatsApp message.
   Field options: type (text, tel, email, date, time, number, select, textarea, checks, duration, sum, note),
   req:false = optional, opt = choices, list = datalist id, past = date must be in the past,
   after = {k, strict} date must be after another field, show = {k, in:[values]} or {k, gt:number},
   pattern + msg = format check, min/max/val for numbers, span = width out of 12.
   --------------------------------------------------------------------- */
const EG_AIRPORTS = AIRPORTS.filter((a) => a[2] === "Egypt").map((a) => a[1] + " (" + a[0] + ")");
const YEAR = new Date().getFullYear();
const SESSIONS = [YEAR + "/" + (YEAR + 1), (YEAR + 1) + "/" + (YEAR + 2), "Not sure yet"];
const STATUS = ["Admitted — I have an admission letter", "Application submitted — awaiting decision", "Not yet applied"];
const LEVELS = ["Undergraduate (Bachelor’s)", "Postgraduate (Master’s / PhD)", "Arabic language programme", "Not sure yet"];
const PURPOSE = ["Tourism", "Business", "Visiting family or friends", "Medical", "Other"];
const FLIGHT_NO = { pattern: "^[A-Za-z0-9]{2}\\s?[0-9]{1,4}[A-Za-z]?$", msg: "Enter a flight number such as MS876." };
const F = {
  name: { k: "Full name", auto: "name" },
  pname: { k: "Full name (as in passport)", auto: "name" },
  nat: { k: "Nationality", list: "nationalities", ph: "e.g. Nigerian" },
  res: { k: "Country of residence", list: "countries" },
  wa: { k: "WhatsApp number", type: "tel" },
  email: { k: "Email", type: "email", req: false, auto: "email" },
  dep: { k: "Departure city", airport: true },
  gender: { k: "Gender", type: "select", opt: ["Male", "Female"] },
  dob: { k: "Date of birth", type: "date", past: true, auto: "bday" },
  job: { k: "Occupation", req: false },
  notes: { k: "Additional information", type: "textarea", req: false, span: 12 },
  pax: { k: "Number of travellers", type: "number", min: 1, max: 50, val: 1 }
};
const personal = () => [F.pname, F.gender, F.dob, F.nat, F.res, F.job, F.wa, F.email];
const passport = (travelKey) => [
  { k: "Passport number", pattern: "^[A-Za-z0-9]{6,12}$", msg: "Enter 6–12 letters or numbers, without spaces.", auto: "off" },
  { k: "Passport issue date", type: "date", past: true },
  { k: "Passport expiry date", type: "date", after: { k: travelKey, strict: true }, msg: "Must be valid beyond your travel date." },
  { k: "Place of issue", req: false }
];

const FORMS = {
  "voa-price": {
    title: "Egypt Visa on Arrival: request price",
    intro: "Tell us about your trip and we will send the current price on WhatsApp.",
    ask: "I would like the current price for an *Egypt Visa on Arrival* (visa approval and OK to Board).",
    submit: "Request price",
    groups: [
      { title: "Your details", fields: [F.name, F.nat, F.wa] },
      { title: "Your trip", fields: [F.dep, { k: "Travel date", type: "date" }, F.pax] }
    ]
  },
  "voa-apply": {
    title: "Apply: Egypt Visa on Arrival",
    intro: "We use these details to obtain your Egypt Visa Approval and, where your airline requires it, your OK to Board clearance. Passport scans and photos are sent to our team on WhatsApp after we reply.",
    ask: "I would like to *apply for an Egypt Visa on Arrival* (visa approval and OK to Board).",
    submit: "Review application",
    groups: [
      { title: "Personal details", fields: personal() },
      { title: "Passport details", fields: passport("Travel date") },
      { title: "Travel details", fields: [
        F.dep,
        { k: "Arrival airport in Egypt", type: "select", opt: EG_AIRPORTS },
        { k: "Travel date", type: "date" },
        { k: "Return date", type: "date", req: false, after: { k: "Travel date", strict: true }, msg: "Must be after your travel date." },
        { k: "Flight ticket", type: "select", opt: ["Already booked", "Please book it for me"] },
        { k: "Airline", show: { k: "Flight ticket", in: ["Already booked"] }, ph: "e.g. EgyptAir" },
        { k: "Flight number", show: { k: "Flight ticket", in: ["Already booked"] }, ph: "e.g. MS876", ...FLIGHT_NO },
        { k: "Purpose of visit", type: "select", opt: PURPOSE },
        { k: "Hotel or address in Egypt", req: false },
        F.pax
      ] },
      { title: "Anything else", fields: [F.notes] }
    ]
  },
  "sticker-price": {
    title: "Egypt Sticker Visa: request price",
    intro: "Tell us where you will apply from and we will send the current price on WhatsApp.",
    ask: "I would like the current price for an *Egypt Sticker Visa*.",
    submit: "Request price",
    groups: [
      { title: "Your details", fields: [F.name, F.nat, F.wa, { k: "Country where you will apply", list: "countries" }] },
      { title: "Your trip", fields: [{ k: "Purpose of visit", type: "select", opt: PURPOSE }, { k: "Planned travel date", type: "date" }] }
    ]
  },
  "sticker-apply": {
    title: "Apply: Egypt Sticker Visa",
    intro: "Send your details and we will reply with your document checklist and next steps. Scans and photos are shared with our team on WhatsApp.",
    ask: "I would like to *apply for an Egypt Sticker Visa*.",
    submit: "Review application",
    groups: [
      { title: "Personal details", fields: personal() },
      { title: "Passport details", fields: passport("Travel date") },
      { title: "Travel details", fields: [
        { k: "Purpose of visit", type: "select", opt: PURPOSE },
        { k: "Country where you will apply", list: "countries" },
        { k: "Travel date", type: "date" },
        { k: "Return date", type: "date", after: { k: "Travel date", strict: true }, msg: "Must be after your travel date." },
        F.dep,
        { k: "Accommodation in Egypt", req: false, ph: "Hotel name or address" },
        { k: "Visited Egypt before?", type: "select", opt: ["No", "Yes"] }
      ] },
      { title: "Supporting documents", fields: [
        { k: "Documents you already have", type: "checks", opt: ["Bank statement (last 6 months)", "Employment letter or business documents", "Invitation letter", "Hotel booking", "Flight reservation", "Previous visas", "Passport photographs"] },
        { k: "Please arrange for me", type: "checks", opt: ["Flight reservation", "Hotel booking"] },
        F.notes
      ] }
    ]
  },
  "student-price": {
    title: "Egypt Student Visa: request price",
    intro: "Tell us about your studies and we will send the current price on WhatsApp.",
    ask: "I would like the current price for an *Egypt Student Visa*.",
    submit: "Request price",
    groups: [
      { title: "Your details", fields: [F.name, F.nat, F.wa] },
      { title: "Your studies", fields: [
        { k: "Preferred university", list: "unilist", req: false },
        { k: "Admission status", type: "select", opt: STATUS },
        { k: "Price needed for", type: "checks", opt: ["Student visa", "Flight ticket", "Admission processing"], checked: ["Student visa"] }
      ] }
    ]
  },
  "student-apply": {
    title: "Apply: Egypt Student Visa",
    intro: "Send your details and we will reply with the next steps for your student visa. Certificates and scans are shared with our team on WhatsApp.",
    ask: "I would like to *apply for an Egypt Student Visa*.",
    submit: "Review application",
    groups: [
      { title: "Personal details", fields: personal() },
      { title: "Passport details", fields: passport("Intended travel date") },
      { title: "Study details", fields: [
        { k: "Preferred university", list: "unilist" },
        { k: "Intended course", list: "courses" },
        { k: "Level of study", type: "select", opt: LEVELS },
        { k: "Admission status", type: "select", opt: STATUS },
        { k: "Admission letter reference", req: false, show: { k: "Admission status", in: [STATUS[0]] } },
        { k: "Do you need admission processing?", type: "select", opt: ["Yes", "No"], show: { k: "Admission status", in: [STATUS[1], STATUS[2]] } },
        { k: "Academic session", type: "select", opt: SESSIONS }
      ] },
      { title: "Travel details", fields: [
        F.dep,
        { k: "Intended travel date", type: "date" },
        { k: "Accommodation needed", type: "select", opt: ["University hostel", "Private accommodation", "Not needed", "Not sure"] },
        F.notes
      ] }
    ]
  },
  "admission": {
    title: "Admission processing enquiry",
    intro: "Admission processing fees vary depending on your preferred university and programme. Send your details and our team will reply with the applicable fees and further information.",
    ask: "I would like information on *admission processing* for a university in Egypt, including the applicable fees.",
    submit: "Send enquiry",
    groups: [
      { title: "Student details", fields: [F.name, F.nat, F.res, F.wa, F.email] },
      { title: "Study plans", fields: [
        { k: "Highest qualification", type: "select", opt: ["WAEC / NECO (SSCE)", "A-level / IJMB / JUPEB", "Diploma / ND / HND", "Bachelor’s degree", "Master’s degree", "Other"] },
        { k: "Preferred university", list: "unilist" },
        { k: "Second-choice university", list: "unilist", req: false },
        { k: "Intended course", list: "courses" },
        { k: "Level of study", type: "select", opt: LEVELS },
        { k: "Academic session", type: "select", opt: SESSIONS }
      ] },
      { title: "Other help", fields: [
        { k: "I also need help with", type: "checks", opt: ["Student visa", "Flight ticket", "Accommodation", "Airport pickup"] },
        F.notes
      ] }
    ]
  },
  "student-package": {
    title: "Egypt Student Travel Package: request price",
    intro: "Choose what to include and we will send a quote on WhatsApp.",
    ask: "I would like a quote for the *Egypt Student Travel Package*.",
    submit: "Request package price",
    groups: [
      { title: "Student details", fields: [F.name, F.nat, F.wa] },
      { title: "Study and travel", fields: [
        { k: "University", list: "unilist", req: false },
        { k: "Admission status", type: "select", opt: STATUS },
        { type: "note", k: "_fee", text: "Admission processing fees vary depending on your preferred university and programme and are quoted separately. Tick “Admission processing fees” below to receive them too.", show: { k: "Admission status", in: [STATUS[1], STATUS[2]] } },
        F.dep,
        { k: "Intended travel date", type: "date" },
        { k: "Include in my quote", type: "checks", opt: ["Flight ticket", "Student visa", "Visa processing assistance", "Travel guidance", "Travel documentation assistance", "Admission processing fees"], checked: ["Flight ticket", "Student visa", "Visa processing assistance", "Travel guidance", "Travel documentation assistance"] },
        F.notes
      ] }
    ]
  },
  "transfer": {
    title: "Airport pickup and transfers",
    intro: "Tell us your airport and flight times and we will confirm your driver on WhatsApp.",
    ask: "I would like to book an *airport pickup / transfer in Egypt*.",
    submit: "Request transfer",
    groups: [
      { title: "Your details", fields: [F.name, F.wa] },
      { title: "Transfer", fields: [
        { k: "Airport", type: "select", opt: EG_AIRPORTS },
        { k: "Service", type: "select", opt: ["Arrival pickup", "Departure drop-off", "Arrival and departure"] },
        { k: "Arrival date", type: "date", show: { k: "Service", in: ["Arrival pickup", "Arrival and departure"] } },
        { k: "Arrival time", type: "time", show: { k: "Service", in: ["Arrival pickup", "Arrival and departure"] } },
        { k: "Arrival flight number", req: false, show: { k: "Service", in: ["Arrival pickup", "Arrival and departure"] }, ...FLIGHT_NO },
        { k: "Departure date", type: "date", after: { k: "Arrival date" }, msg: "Must be on or after your arrival date.", show: { k: "Service", in: ["Departure drop-off", "Arrival and departure"] } },
        { k: "Departure time", type: "time", show: { k: "Service", in: ["Departure drop-off", "Arrival and departure"] } },
        { k: "Hotel or address in Egypt" },
        { k: "Passengers", type: "number", min: 1, max: 30, val: 1 },
        { k: "Pieces of luggage", type: "number", min: 0, max: 60, req: false },
        F.notes
      ] }
    ]
  },
  "consult": {
    title: "Travel consultation",
    intro: "Ask us about travel planning, visa procedures or Egypt travel requirements.",
    ask: "I would like a *travel consultation*.",
    submit: "Send question",
    groups: [
      { title: "Your details", fields: [F.name, F.nat, F.wa] },
      { title: "Your question", fields: [
        { k: "Topic", type: "select", opt: ["Travel planning", "Egypt visa procedures", "Egypt travel and entry requirements", "Studying in Egypt", "Other"] },
        { k: "Preferred university", list: "unilist", req: false, show: { k: "Topic", in: ["Studying in Egypt"] } },
        { k: "Intended course", list: "courses", req: false, show: { k: "Topic", in: ["Studying in Egypt"] } },
        { k: "Planned travel date", type: "date", req: false },
        { k: "Preferred contact", type: "select", opt: ["WhatsApp chat", "Phone call"] },
        { k: "Your question", type: "textarea", span: 12 }
      ] }
    ]
  },
  "agency": {
    title: "Travel agency partnership",
    intro: "Tell us about your agency and we will reply on WhatsApp with our agency quotation and requirements.",
    ask: "I am contacting you on behalf of a *travel agency* about an Egypt services partnership.",
    submit: "Send partnership enquiry",
    groups: [
      { title: "Your agency", fields: [F.name, { k: "Agency name" }, { k: "City / State", ph: "e.g. Ikeja, Lagos" }, F.wa, F.email] },
      { title: "What you need", fields: [
        { k: "Main service", type: "select", opt: ["Egypt Visa on Arrival approval with OK to Board", "Egypt sticker visa", "Egypt student visa / admission", "Flights", "Hotels and airport transfers", "Group travel", "Several services"] },
        { k: "Expected Egypt applications per month", type: "select", req: false, opt: ["1 to 5", "6 to 20", "21 to 50", "More than 50", "Not sure yet"] },
        { k: "Message", type: "textarea", span: 12, req: false, ph: "e.g. We send clients to Egypt every month and need a reliable OK to Board partner" }
      ] }
    ]
  },
  "excursion": {
    title: "Sightseeing and excursions",
    intro: "Tell us which experience you would like and when, and we will plan it around your dates.",
    ask: "I would like to plan *sightseeing / an excursion in Egypt*.",
    submit: "Plan my excursion",
    groups: [
      { title: "Your details", fields: [F.name, F.wa] },
      { title: "Excursion", fields: [
        { k: "Experience", type: "select", opt: ["Pyramids & Cairo", "Nile cruise (Luxor – Aswan)", "Luxor & Aswan", "Hurghada & Red Sea", "Desert safari", "Custom itinerary"] },
        { k: "Preferred date", type: "date" },
        { k: "Number of days", type: "number", min: 1, max: 30, val: 1 },
        F.pax,
        { k: "Hotel or city you are staying in", req: false },
        F.notes
      ] }
    ]
  },
  "general": {
    title: "Send us a message",
    intro: "Tell us what you need and we will reply on WhatsApp.",
    ask: "I would like to make an enquiry.",
    submit: "Send message",
    groups: [
      { title: "Your details", fields: [F.name, F.wa, F.email] },
      { title: "Your enquiry", fields: [
        { k: "Service", type: "select", opt: ["Egypt travel / tour package", "Egypt visa", "Study in Egypt / student travel", "Hotel reservation", "Airport transfer", "Flight reservation", "Travel consultation", "Other"] },
        { k: "Planned travel date", type: "date", req: false },
        { k: "Message", type: "textarea", span: 12, req: false, ph: "e.g. I would like to visit Cairo and Luxor in April with my family" }
      ] }
    ]
  },
  "tour": {
    span: 4,
    ask: "I would like a quote for an *Egypt tour package*.",
    submit: "Get my package quote",
    groups: [
      { title: "Your details", fields: [F.name, F.nat, F.wa] },
      { title: "Travel dates", fields: [
        { k: "Departure country", list: "countries", ph: "e.g. Nigeria" },
        { k: "Departure city", airport: true },
        { type: "note", k: "_d", text: "", span: 4, hideEmpty: true },
        { k: "Departure date", type: "date" },
        { k: "Return date", type: "date", after: { k: "Departure date", strict: true }, msg: "Must be after your departure date." },
        { k: "Length of stay", type: "duration", from: "Departure date", to: "Return date" }
      ] },
      { title: "Travellers", fields: [
        { k: "Adults", type: "number", min: 1, max: 30, val: 2 },
        { k: "Children", type: "number", min: 0, max: 20, val: 0 },
        { k: "Total travellers", type: "sum", of: ["Adults", "Children"] },
        { k: "Children’s ages", show: { k: "Children", gt: 0 }, ph: "e.g. 4 and 9" }
      ] },
      { title: "Package and accommodation", fields: [
        { k: "Preferred package", type: "select", opt: PACKAGES.map((p) => p.name).concat("Not sure — please advise") },
        { k: "Accommodation preference", type: "select", opt: ["3-star hotel", "4-star hotel", "5-star hotel", "Nile-view or Pyramids-view hotel", "Apartment", "No preference"] },
        { k: "Room type", type: "select", opt: ["Single", "Double / twin", "Family room", "Several rooms"], req: false },
        { k: "Additional requests", type: "textarea", req: false, span: 12, ph: "e.g. Nile cruise, Red Sea days, halal meals, airport pickup" }
      ] }
    ]
  }
};

