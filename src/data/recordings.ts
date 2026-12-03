// Bundled English speech keyed by the exact script and accent.
const recordings: Record<string, number> = {
  'grammar|en-GB|Does your train leave at eight?': require('../../assets/voice/grammar-present-question-gb.wav'),
  'grammar|en-US|My train leaves at eight every morning.': require('../../assets/voice/grammar-present-statement-us.wav'),
  'recording|Mia: Where will the briefing take place?\nBen: A. At half past eight.\nBen: B. In the small conference room.\nBen: C. Yes, it was brief.': require('../../assets/voice/toeic-2-abc.wav'),
  'recording|Receptionist: The Saturday class is full, but we have spaces on Sunday.\nCaller: Sunday works. How much is it?\nReceptionist: Eighteen pounds, including materials.': require('../../assets/voice/ielts-1.mp3'),
  'recording|Welcome to our library. The quiet study area is upstairs. Computers on the ground floor are free to use, but please book a slot at the desk. Printing costs ten pence per page.': require('../../assets/voice/ielts-2.mp3'),
  'recording|Maya: I think interviews will tell us more than a questionnaire.\nBen: I agree, but we only have a week.\nTutor: Start with six interviews, then decide whether you need any more.': require('../../assets/voice/ielts-3.mp3'),
  'recording|Today we will look at how a city measured the effects of planting trees. Its planners started with a map of shade. On each street, volunteers put a sensor beside a bench. They took the first readings at dawn, before the pavements warmed up. During the afternoon, they measured the temperature of the pavement itself. The busiest streets had very little wind. On streets with mature trees, the coolest spot was usually under the widest canopy. Water was important too. The team collected rain in tanks and covered the soil with mulch. A school offered its garden for the next phase of the study. Pupils will record changes every Friday.': require('../../assets/voice/ielts-4.mp3'),
  'recording|A. A cup is resting on a saucer.\nB. A woman is pouring milk.\nC. Several glasses are on a shelf.\nD. Someone is clearing a table.': require('../../assets/voice/toeic-1.mp3'),
  'recording|Where will the briefing take place?\nA. At half past eight.\nB. In the small conference room.\nC. Yes, it was brief.\nD. I take the bus.': require('../../assets/voice/toeic-2.mp3'),
  "recording|Mia: The printer paper hasn't arrived.\nLeo: I'll call the supplier. Meanwhile, there are two boxes in the training room.\nMia: Thanks, I'll get those now.": require('../../assets/voice/toeic-3.mp3'),
  'recording|Attention passengers. The nine fifteen train to Lakewood will depart from platform four instead of platform two. Its departure time is unchanged.': require('../../assets/voice/toeic-4.mp3'),
  "en-US|Hi there! I'm Echo, your English tutor. How's your day going?": require('../../assets/voice/echo-1-us.mp3'),
  "en-GB|Hi there! I'm Echo, your English tutor. How's your day going?": require('../../assets/voice/echo-1-gb.mp3'),
  "en-US|Let's talk about travel! Where would you love to go next, and why?": require('../../assets/voice/echo-2-us.mp3'),
  "en-GB|Let's talk about travel! Where would you love to go next, and why?": require('../../assets/voice/echo-2-gb.mp3'),
  "en-US|Let's practice workplace English. What does a typical day at work look like for you?": require('../../assets/voice/echo-3-us.mp3'),
  "en-GB|Let's practice workplace English. What does a typical day at work look like for you?": require('../../assets/voice/echo-3-gb.mp3'),
};
export function recordingFor(text: string, language: string, grammar = false) {
  if (grammar) return recordings['grammar|' + language + '|' + text];
  return recordings[language + '|' + text] ?? recordings['recording|' + text];
}
