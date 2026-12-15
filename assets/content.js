/* Concept pages (from the NCM 103 Infection Control PPT) and practice question bank.
   Practice items are NEW items written in the style of the Evaluation Exam. The 30 Evaluation Exam
   items themselves stay on the server and are used only for the actual exam. */
window.NCM = {
  concepts: [
    {
      id: 'c1', title: 'Chain of infection', sub: 'Body defenses and health care-associated infections', minutes: 6, accent: '#0E8A8F',
      lead: 'Infection spreads only when all six links are connected. Break any one link and it stops.',
      blocks: [
        { t: 'case', h: 'Meet Mr. Santos', p: '68 years old, admitted for an infected abdominal surgical wound. Wound culture: MRSA. He has diabetes mellitus and an indwelling urinary catheter. The next bed has an 80-year-old woman with a pressure injury.', ask: 'How could MRSA travel from Mr. Santos to his neighbor? List every route you can see.' },
        { t: 'h', text: 'The six links' },
        { t: 'chain', items: [
          { h: 'Infectious agent', p: 'The microorganism', ex: 'MRSA' },
          { h: 'Reservoir', p: 'Where it lives and multiplies', ex: "Mr. Santos's wound" },
          { h: 'Portal of exit', p: 'How it leaves the reservoir', ex: 'Wound drainage' },
          { h: 'Mode of transmission', p: 'How it travels', ex: 'Hands, shared stethoscope' },
          { h: 'Portal of entry', p: 'How it gets into a new host', ex: "Neighbor's pressure injury" },
          { h: 'Susceptible host', p: 'A person who can get sick', ex: 'Elderly neighbor' }
        ] },
        { t: 'callout', tone: 'tip', text: 'Hand hygiene breaks the link nurses control most often: the mode of transmission.' },
        { t: 'h', text: 'Nursing actions that break each link' },
        { t: 'table', head: ['Link', 'What the nurse does'], rows: [
          ['Infectious agent', 'Clean and disinfect equipment; give antimicrobials as ordered'],
          ['Reservoir', 'Change soiled dressings; keep linens and surfaces clean and dry'],
          ['Portal of exit', 'Cover wounds; cover coughs; handle drainage with gloves'],
          ['Mode of transmission', 'Hand hygiene; PPE; dedicated equipment; isolation'],
          ['Portal of entry', 'Sterile technique for invasive procedures; skin and catheter care'],
          ['Susceptible host', 'Nutrition, rest, glucose control, immunization, skin care']
        ] },
        { t: 'h', text: 'Four stages of infection' },
        { t: 'steps', items: [
          { h: 'Incubation', p: 'From entry of the organism to the first symptoms' },
          { h: 'Prodromal', p: 'Vague signs such as malaise and low-grade fever. The client is already highly infectious.' },
          { h: 'Illness', p: 'Specific signs and symptoms of the infection appear' },
          { h: 'Convalescence', p: 'Acute symptoms subside and the client recovers' }
        ] },
        { t: 'cards', items: [
          { h: 'Localized signs', p: 'Redness, warmth, swelling, pain, loss of function' },
          { h: 'Systemic signs', p: 'Fever, malaise, WBC above 10,000/mm³' }
        ] },
        { t: 'callout', tone: 'warn', text: 'Clients can spread infection during the prodromal stage, before any diagnosis. That is why standard precautions apply to everyone.' },
        { t: 'h', text: 'Body defenses and HAIs' },
        { t: 'cards', items: [
          { h: 'Body defenses', p: 'Intact skin and mucous membranes (first line). Normal flora, cilia, tears, stomach acid. Inflammatory response. Immune response: antibodies and cells.' },
          { h: 'Health care-associated infection (HAI)', p: 'Not present or incubating on admission; appears 48 hours or more after admission. Common types: catheter-associated UTI, surgical site infection, bloodstream infection, pneumonia.' },
          { h: 'HAI risk factors', p: 'Old age, diabetes, steroids, invasive devices, open wounds, long hospital stay. Mr. Santos has four of them.' }
        ] }
      ]
    },
    {
      id: 'c2', title: 'Precautions and PPE', sub: 'Standard and transmission-based precautions; putting on and removing PPE', minutes: 7, accent: '#3566D6',
      lead: 'Everyone gets standard precautions. Clients with known or suspected infections get extra precautions based on how the germ travels.',
      blocks: [
        { t: 'h', text: 'Standard precautions apply to every client' },
        { t: 'callout', tone: 'tip', text: 'Blood, body fluids, non-intact skin and mucous membranes of every client are treated as potentially infectious.' },
        { t: 'cards', items: [
          { h: 'Hand hygiene', p: 'WHO 5 Moments, every time' },
          { h: 'PPE by risk', p: 'Gloves, gown, mask, eye protection as needed' },
          { h: 'Safe injections', p: 'One needle, one syringe, one use. No recapping.' },
          { h: 'Respiratory hygiene', p: 'Cover coughs; mask the coughing client' },
          { h: 'Clean environment', p: 'Clean and disinfect equipment and surfaces' },
          { h: 'Waste and linen', p: 'Segregate at the point of use' }
        ] },
        { t: 'h', text: 'Transmission-based precautions' },
        { t: 'compare', cols: [
          { h: 'Contact', tone: 'amber', rows: [['Examples', 'MRSA, C. difficile, scabies, draining wounds'], ['PPE', 'Gown and gloves'], ['Room', 'Private room or cohort; dedicated equipment']] },
          { h: 'Droplet', tone: 'blue', rows: [['Examples', 'Influenza, meningococcal meningitis, pertussis'], ['PPE', 'Surgical mask within close range'], ['Room', 'Private room; client wears a mask in transport']] },
          { h: 'Airborne', tone: 'teal', rows: [['Examples', 'Tuberculosis, measles, chickenpox'], ['PPE', 'Fit-tested N95 respirator'], ['Room', 'Airborne infection isolation room (negative pressure)']] }
        ] },
        { t: 'callout', tone: 'warn', text: 'Chickenpox needs airborne plus contact precautions. C. difficile needs soap-and-water handwashing because alcohol does not kill spores.' },
        { t: 'h', text: 'Putting on PPE' },
        { t: 'steps', items: [
          { h: 'Hand hygiene', p: 'Before you start. Keep hands away from your face.' },
          { h: 'Gown', p: 'Opening at the back; neck to knees, arms to wrists; tie at neck and waist' },
          { h: 'Mask or respirator', p: 'Ties or loops secure; mold the nose strip; fit under the chin' },
          { h: 'Goggles or face shield', p: 'Place over eyes and face; adjust to fit' },
          { h: 'Gloves', p: 'Last, with the cuffs pulled over the gown cuffs' }
        ] },
        { t: 'h', text: 'Removing PPE' },
        { t: 'steps', items: [
          { h: 'Gloves', p: 'Glove-to-glove, then skin-to-skin; turn inside out' },
          { h: 'Goggles or face shield', p: 'Lift from the back by the headband or ear pieces' },
          { h: 'Gown', p: 'Untie; pull from the neck and shoulders; roll inside out' },
          { h: 'Mask or respirator', p: 'Bottom ties, then top; never touch the front' },
          { h: 'Hand hygiene', p: 'Immediately after removing all PPE' }
        ] },
        { t: 'callout', tone: 'tip', text: 'Remove a respirator only after you leave the room and close the door. The outside of gloves and the fronts of goggles, gown and mask are contaminated.' }
      ]
    },
    {
      id: 'c3', title: 'Hand hygiene', sub: 'Handwashing, alcohol-based hand rub and the WHO 5 Moments', minutes: 5, accent: '#2E9E6B',
      lead: 'Hand hygiene is the single most important measure against HAIs.',
      blocks: [
        { t: 'h', text: 'Handwash or hand rub?' },
        { t: 'facts', items: [
          { big: '40–60', unit: 'seconds, whole procedure', h: 'Soap and water', p: 'When hands are visibly soiled, after C. difficile contact, and after using the toilet.' },
          { big: '20–30', unit: 'seconds, until hands are dry', h: 'Alcohol-based hand rub', p: 'Preferred for routine care when hands are not visibly soiled: faster, more effective, better tolerated by skin.' }
        ] },
        { t: 'callout', tone: 'warn', text: 'Do not wash and then immediately rub with alcohol. Never use hot water. No rings and no artificial nails.' },
        { t: 'h', text: 'WHO 5 Moments' },
        { t: 'steps', numbered: true, items: [
          { h: 'Before touching a patient', p: 'Taking BP, helping a client sit up' },
          { h: 'Before a clean or aseptic procedure', p: 'Catheter insertion, sterile gloving' },
          { h: 'After body fluid exposure risk', p: 'Emptying a urine bag, removing gloves' },
          { h: 'After touching a patient', p: 'After taking a pulse' },
          { h: 'After touching patient surroundings', p: 'Adjusting the IV pump, fixing linens' }
        ] },
        { t: 'callout', tone: 'tip', text: 'Moments 1 and 2 protect the client. Moments 3, 4 and 5 protect the nurse and the environment.' },
        { t: 'h', text: 'Cover every surface with friction' },
        { t: 'steps', items: [
          { h: 'Palm to palm', p: '' },
          { h: 'Right palm over left back of hand, fingers interlaced, and vice versa', p: '' },
          { h: 'Palm to palm, fingers interlaced', p: '' },
          { h: 'Backs of fingers to opposing palms, fingers interlocked', p: '' },
          { h: 'Rotational rubbing of each thumb', p: '' },
          { h: 'Fingertips rubbed in the opposite palm, both directions', p: '' }
        ] },
        { t: 'h', text: 'Handwashing with soap and water' },
        { t: 'steps', items: [
          { h: 'Wet your hands', p: 'Use water that is not hot' },
          { h: 'Apply soap', p: 'Enough to cover all hand surfaces' },
          { h: 'Rub', p: 'Use the six friction steps above' },
          { h: 'Rinse', p: 'Keep your hands lower than your elbows' },
          { h: 'Dry', p: 'Pat from the fingers toward the wrists' },
          { h: 'Close the faucet', p: 'Use the paper towel' }
        ] }
      ]
    },
    {
      id: 'c4', title: 'Medical and surgical asepsis', sub: 'Sterile technique, sterile field and open-method gloving', minutes: 7, accent: '#6A5BD1',
      lead: 'Clean technique lowers the number of germs. Sterile technique removes all of them from the area or object.',
      blocks: [
        { t: 'table', head: ['', 'Medical asepsis (clean)', 'Surgical asepsis (sterile)'], rows: [
          ['Goal', 'Reduce the number and spread of microorganisms', 'Eliminate all microorganisms from an area or object'],
          ['Used for', 'Giving oral meds, bed making, vital signs, isolation care', 'Catheter insertion, injections, sterile dressings, surgery'],
          ['Hand hygiene', 'Hands lower than elbows when washing', 'Surgical hand antisepsis before surgery'],
          ['Gloves', 'Clean examination gloves', 'Sterile gloves']
        ] },
        { t: 'h', text: 'Principles of sterile technique' },
        { t: 'checks', items: [
          'Sterile touches sterile only',
          'The outer 2.5 cm (1 inch) of the field is unsterile',
          'Keep sterile items above the waist and in sight',
          'A wet field is contaminated (strike-through)',
          'Never turn your back on or leave the field',
          'Do not talk, cough or reach over the field',
          'Check the package: intact, dry, indicator changed, in date',
          'When in doubt, consider it contaminated'
        ] },
        { t: 'h', text: 'Setting up a sterile field' },
        { t: 'steps', items: [
          { h: 'Prepare', p: 'Clean, dry surface at waist level; hand hygiene' },
          { h: 'Open the pack', p: 'Far flap first, then the sides, near flap last' },
          { h: 'Add items', p: 'Peel the wrapper; drop items from about 15 cm' },
          { h: 'Pour solution', p: 'Cap inside up; label in your palm; pour from 10 to 15 cm' }
        ] },
        { t: 'callout', tone: 'warn', text: 'Add all sterile items and solutions with clean bare hands BEFORE you put on sterile gloves. Then the gloves touch only sterile things.' },
        { t: 'h', text: 'Open method of sterile gloving' },
        { t: 'steps', items: [
          { h: 'Hand hygiene', p: 'Alcohol rub before opening the package' },
          { h: 'Open the wrapper', p: 'Inner wrapper on a clean, dry surface; cuffs toward you' },
          { h: 'First glove', p: 'Bare hand holds only the folded cuff (the inside); pull on' },
          { h: 'Second glove', p: 'Gloved fingers slide under the cuff (the outside); thumb away' },
          { h: 'Adjust', p: 'Interlock fingers; keep hands above the waist and in sight' }
        ] },
        { t: 'callout', tone: 'tip', text: 'Glove touched your skin, the table edge, or dropped below the waist? Change the gloves.' }
      ]
    },
    {
      id: 'c5', title: 'Waste and sharps safety', sub: 'DOH Health Care Waste Management Manual (2020)', minutes: 4, accent: '#D98E04',
      lead: 'Segregate waste where you make it. The color of the container tells you what goes inside.',
      blocks: [
        { t: 'bins', items: [
          { color: 'yellow', h: 'Yellow', p: 'Infectious, pathological and anatomical waste. Sharps go in a puncture-proof container.' },
          { color: 'brown', h: 'Brown', p: 'Pharmaceutical and chemical waste, such as expired drugs and a broken mercury thermometer.' },
          { color: 'orange', h: 'Orange liner', p: 'Radioactive waste' },
          { color: 'black', h: 'Black', p: 'Non-biodegradable general waste, such as clean plastic wrappers.' },
          { color: 'green', h: 'Green', p: 'Biodegradable general waste, such as food scraps and peelings.' }
        ] },
        { t: 'callout', tone: 'warn', text: 'The 2020 manual differs from the older scheme many students saw (red for sharps, yellow with black band for chemicals). Follow the color coding posted in your affiliated hospital and check it against this manual.' },
        { t: 'h', text: 'Sharps safety' },
        { t: 'compare', cols: [
          { h: 'Prevent', tone: 'teal', rows: [['Never', 'Recap a used needle with two hands'], ['Bring', 'The sharps container to the point of use'], ['Replace', 'Close and replace the container when three-quarters full'], ['Never', 'Open a sealed waste bag to sort it again']] },
          { h: 'If you are pricked', tone: 'amber', rows: [['1', 'Wash the site with soap and water; do not squeeze'], ['2', 'Report at once to your CI and the nurse-in-charge'], ['3', "Follow the facility's post-exposure protocol"], ['4', 'Document the incident']] }
        ] },
        { t: 'callout', tone: 'tip', text: 'Post-exposure care is time-sensitive, so reporting is never delayed.' }
      ]
    }
  ],

  bank: {
    c1: [
      { id: 'c1p1', type: 'mcq', q: 'Mr. Santos has a draining infected wound. Which nursing action breaks the link at the portal of exit?', o: ['Cover the wound with a clean dressing and handle the drainage with gloves', 'Give him high-protein meals and enough rest', 'Place his stethoscope away from the neighboring bed', 'Teach his wife to wash her hands before leaving'], a: 0, r: 'The portal of exit is how the germ leaves the reservoir. Covering the wound and handling drainage with gloves keeps it from leaving. Nutrition supports the host, equipment care targets the mode of transmission, and the wife\'s hand hygiene breaks the mode of transmission as well.' },
      { id: 'c1p2', type: 'mcq', q: 'A student nurse feels tired and has a low-grade fever, but no cough, rash or other specific signs yet. Which statement about this stage is correct?', o: ['It is the incubation stage; she cannot spread the infection yet', 'It is the prodromal stage; she can already spread the infection', 'It is the illness stage; specific signs always appear first', 'It is the convalescence stage; she is recovering'], a: 1, r: 'Vague signs such as malaise and low-grade fever mark the prodromal stage. The client is highly infectious now, before a diagnosis, which is why standard precautions apply to everyone.' },
      { id: 'c1p3', type: 'mcq', q: 'Which client has a health care-associated infection?', o: ['A client with cellulitis from a garden wound, present on admission', 'A client with fever and a red, warm IV site on the 5th hospital day', 'A client admitted with measles who was exposed 10 days before admission', 'A client with pneumonia seen on the chest x-ray taken in the emergency room'], a: 1, r: 'An HAI was not present or incubating on admission and appears 48 hours or more after admission. The IV-site infection on day 5 fits. The other three were present or incubating at admission.' },
      { id: 'c1p4', type: 'sata', q: 'Which clients have a higher risk for health care-associated infections? Select all that apply.', o: ['An 80-year-old with an indwelling urinary catheter', 'A client on long-term steroid therapy', 'A 25-year-old admitted for one day for an annual check-up', 'A client with diabetes and an open surgical wound', 'A client with a central line and a 3-week hospital stay', 'A well-nourished adult with intact skin who is being discharged today'], a: [0, 1, 3, 4], r: 'Old age, steroids, diabetes, open wounds, invasive devices and a long stay all raise HAI risk. A short stay with intact skin and good nutrition does not.' },
      { id: 'c1p5', type: 'match', q: 'Match each nursing action with the link in the chain of infection it breaks.', left: ['Clean and disinfect equipment', 'Change soiled dressings', 'Cover coughs', 'Hand hygiene', 'Sterile technique for catheter insertion', 'Immunization and glucose control'], right: ['Infectious agent', 'Reservoir', 'Portal of exit', 'Mode of transmission', 'Portal of entry', 'Susceptible host'], a: [0, 1, 2, 3, 4, 5], r: 'Cleaning equipment targets the agent, dressing changes remove the reservoir, covering coughs blocks exit, hand hygiene stops transmission, sterile technique guards the portal of entry, and immunization and glucose control strengthen the host.' }
    ],
    c2: [
      { id: 'c2p1', type: 'mcq', q: 'A child is admitted with chickenpox. Which precautions does the nurse prepare?', o: ['Standard precautions only', 'Droplet precautions only', 'Contact precautions only', 'Airborne and contact precautions'], a: 3, r: 'Chickenpox spreads through the air and by contact with the skin lesions, so both airborne precautions (N95 respirator, negative-pressure room) and contact precautions (gown and gloves) are used.' },
      { id: 'c2p2', type: 'mcq', q: 'A client has C. difficile infection. Why does the nurse wash with soap and water instead of using alcohol-based hand rub?', o: ['Alcohol is too expensive for isolation rooms', 'Alcohol does not kill C. difficile spores', 'Soap and water is faster than hand rub', 'Hand rub cannot be used with gloves on'], a: 1, r: 'C. difficile forms spores that alcohol does not kill. Soap and water physically removes them from the hands.' },
      { id: 'c2p3', type: 'mcq', q: 'A nurse is leaving the room of a client with smear-positive tuberculosis. When should she remove her N95 respirator?', o: ['Inside the room, before removing the gloves', 'Inside the room, right after removing the gown', 'After she leaves the room and closes the door', 'In the corridor, after she has left the unit'], a: 2, r: 'Infectious droplet nuclei stay suspended in the room air. The respirator stays on until the nurse is outside the room and the door is closed.' },
      { id: 'c2p4', type: 'order', q: 'Put the steps for removing PPE in the correct order.', items: ['Gloves', 'Goggles or face shield', 'Gown', 'Mask or respirator', 'Hand hygiene'], r: 'Remove the most contaminated items first: gloves, then eye protection, then gown, then mask. Finish with hand hygiene.' },
      { id: 'c2p5', type: 'sata', q: 'Which actions are part of standard precautions for every client? Select all that apply.', o: ['Hand hygiene using the WHO 5 Moments', 'Segregating waste at the point of use', 'Covering coughs and masking a coughing client', 'Recapping used needles with two hands', 'Wearing an N95 respirator for all clients', 'Cleaning and disinfecting shared equipment'], a: [0, 1, 2, 5], r: 'Standard precautions include hand hygiene, waste segregation, respiratory hygiene and a clean environment. Needles are never recapped with two hands, and an N95 is for airborne precautions only.' }
    ],
    c3: [
      { id: 'c3p1', type: 'mcq', q: 'A nurse has just emptied a client\'s urine bag. Which WHO moment for hand hygiene applies?', o: ['Before touching a patient', 'Before a clean or aseptic procedure', 'After body fluid exposure risk', 'After touching patient surroundings'], a: 2, r: 'Emptying a urine bag carries a risk of exposure to body fluids, so hand hygiene is done right after (Moment 3).' },
      { id: 'c3p2', type: 'mcq', q: 'A student washes her hands with soap and water, then immediately applies alcohol-based hand rub. What is the best feedback?', o: ['Good; doing both is safest', 'Choose one method for the situation; doing both dries and irritates the skin', 'Use alcohol first and then soap', 'Use hot water so the rub works faster'], a: 1, r: 'Hand rub and handwashing are alternatives. Washing and then rubbing adds no protection and irritates the skin. Hot water also dries the skin and should not be used.' },
      { id: 'c3p3', type: 'mcq', q: 'Which is the correct way to finish handwashing?', o: ['Dry from the wrists toward the fingers, then touch the faucet', 'Shake the hands dry, then close the faucet with the bare hand', 'Dry from the fingers to the wrists, then close the faucet with the paper towel', 'Rub hand rub on wet hands, then dry with a cloth'], a: 2, r: 'Dry from the cleanest area (fingers) toward the wrists, then use the towel to close the faucet so clean hands do not touch a contaminated faucet.' },
      { id: 'c3p4', type: 'order', q: 'Put the steps of handwashing with soap and water in order.', items: ['Wet the hands with water that is not hot', 'Apply soap', 'Rub using the six friction steps', 'Rinse with hands lower than the elbows', 'Dry from the fingers to the wrists', 'Close the faucet with the paper towel'], r: 'Wet, soap, rub, rinse, dry, then close the faucet with the towel. The hands stay lower than the elbows when rinsing.' },
      { id: 'c3p5', type: 'match', q: 'Match each situation with the WHO moment it shows.', left: ['Taking a client\'s blood pressure', 'Inserting a urinary catheter', 'Removing gloves after wound care', 'Taking a radial pulse', 'Adjusting the IV pump'], right: ['Before touching a patient', 'Before a clean or aseptic procedure', 'After body fluid exposure risk', 'After touching a patient', 'After touching patient surroundings'], a: [0, 1, 2, 3, 4], r: 'These are the examples from the WHO 5 Moments: BP (before touching), catheter insertion (before aseptic procedure), glove removal (after body fluid exposure risk), pulse (after touching), IV pump (after touching surroundings).' }
    ],
    c4: [
      { id: 'c4p1', type: 'mcq', q: 'Which procedure requires sterile gloves and a sterile field?', o: ['Taking an axillary temperature', 'Giving an oral antibiotic', 'Applying a sterile dressing to a surgical wound', 'Changing the bed linen of a client in isolation'], a: 2, r: 'A surgical wound is an open area that must be kept free of all microorganisms, so a sterile dressing needs sterile technique. The other tasks use clean technique.' },
      { id: 'c4p2', type: 'mcq', q: 'When should a student add sterile items and solutions to the sterile field?', o: ['After putting on sterile gloves, using the gloved hands', 'Before putting on sterile gloves, using clean bare hands', 'After putting on sterile gloves, using bare hands', 'At any time, as long as the items are dropped from above'], a: 1, r: 'Items are added before gloving so the sterile gloves touch only sterile things afterward.' },
      { id: 'c4p3', type: 'mcq', q: 'While pouring sterile solution into a basin on the field, which technique is correct?', o: ['Hold the label away from the palm and pour from 30 cm', 'Hold the cap with the inside facing down on the table', 'Hold the bottle with the label in the palm and pour from 10 to 15 cm', 'Rest the bottle rim on the basin edge to avoid splashing'], a: 2, r: 'The label is held in the palm so solution does not run over it. The cap is kept inside up, and a pour from 10 to 15 cm limits splashing and strike-through.' },
      { id: 'c4p4', type: 'sata', q: 'Which statements about sterile technique are correct? Select all that apply.', o: ['Sterile touches sterile only', 'The outer 2.5 cm of the field is considered unsterile', 'A wet sterile field is contaminated', 'The nurse may turn her back to the field for a moment', 'Sterile items are kept above the waist and in sight', 'A pack with an unchanged indicator is fine if the date is valid'], a: [0, 1, 2, 4], r: 'Never turn your back on or leave the field, and an unchanged indicator means the pack may not be sterile. The other principles are correct.' },
      { id: 'c4p5', type: 'order', q: 'Put the steps of open-method sterile gloving in order.', items: ['Perform hand hygiene', 'Open the glove wrapper on a clean, dry surface', 'Pick up the first glove by its folded cuff with the bare hand and pull it on', 'Slide the gloved fingers under the cuff of the second glove and pull it on', 'Interlock the fingers and keep the hands above the waist and in sight'], r: 'The bare hand touches only the inside of the first glove\'s cuff. Then sterile touches sterile: gloved fingers go under the outside of the second cuff.' }
    ],
    c5: [
      { id: 'c5p1', type: 'mcq', q: 'A thermometer containing mercury breaks in the treatment room. In which container does the waste go, according to the DOH HCWM Manual (2020)?', o: ['Yellow container', 'Green container', 'Black container', 'Brown container'], a: 3, r: 'Pharmaceutical and chemical waste, including a broken mercury thermometer, goes in the brown container.' },
      { id: 'c5p2', type: 'mcq', q: 'A student is pricked by a used needle. What should she do first?', o: ['Squeeze the site to make it bleed', 'Wash the site with soap and water, without squeezing', 'Finish the procedure, then report at the end of the shift', 'Apply alcohol and continue the care'], a: 1, r: 'Wash with soap and water and do not squeeze. Then report at once to the CI and the nurse-in-charge. Post-exposure care is time-sensitive.' },
      { id: 'c5p3', type: 'mcq', q: 'A student notices a yellow bag contains a few items that belong in the black bin. The bag is already sealed. What is the correct action?', o: ['Open the bag and re-sort it with bare hands', 'Open the bag and re-sort it using gloves', 'Leave it sealed and do not re-open it to sort it again', 'Empty the bag onto a tray and re-sort it'], a: 2, r: 'A sealed waste bag is never opened again to sort it. The risk of injury and exposure is higher than the risk of a mis-sorted item.' },
      { id: 'c5p4', type: 'match', q: 'Match each waste item with the correct container.', left: ['Blood-soaked gauze', 'Banana peel', 'Clean candy wrapper', 'Expired tablets', 'Used needle, not recapped'], right: ['Yellow container', 'Green container', 'Black container', 'Brown container', 'Yellow puncture-proof sharps container'], a: [0, 1, 2, 3, 4], r: 'Infectious waste is yellow; biodegradable is green; clean non-biodegradable is black; pharmaceutical is brown; sharps go in a puncture-proof container (yellow) without recapping.' },
      { id: 'c5p5', type: 'sata', q: 'Which actions keep the nurse safe from sharps injuries? Select all that apply.', o: ['Bring the sharps container to the point of use', 'Never recap a used needle with two hands', 'Close and replace the container when it is three-quarters full', 'Press the contents down to make more room', 'Report a needlestick at once to the CI and nurse-in-charge', 'Squeeze the pricked site to make it bleed'], a: [0, 1, 2, 4], r: 'Pressing contents down or squeezing the site are unsafe. The others are core sharps safety actions.' }
    ]
  },

  /* 30-item and 5-item columns of the TSU transmutation table (min raw score -> grade). */
  trans: {
    5: [[5, 1], [4, 2], [3, 2.5], [2, 3.5], [1, 4.5], [0, 5]],
    10: [[10, 1], [9, 1.5], [7, 2], [6, 2.5], [5, 3], [4, 3.5], [2, 4], [1, 4.5], [0, 5]],
    30: [[30, 1], [28, 1.25], [26, 1.5], [24, 1.75], [22, 2], [20, 2.25], [18, 2.5], [16, 2.75], [15, 3], [13, 3.25], [11, 3.5], [9, 3.75], [7, 4], [5, 4.25], [3, 4.5], [1, 4.75], [0, 5]]
  }
};
