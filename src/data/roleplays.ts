export interface RoleplayScenario {
  id: string;
  title: string;
  context: 'Work' | 'Interview' | 'Everyday';
  goal: string;
  durationSecs: number;
  starters: string[];
  upgrades: Array<{ instead: string; say: string }>;
  sample: string;
  tip: string;
}

export const ROLEPLAY_SCENARIOS: RoleplayScenario[] = [
  {
    id: 'rp-standup',
    title: 'Daily Stand-up Update',
    context: 'Work',
    goal: 'Give a crisp 3-line update covering yesterday, today, and any blocker without rambling.',
    durationSecs: 60,
    starters: [
      'Yesterday I wrapped up...',
      'Today I am focusing on...',
      'One thing I am waiting on is...',
    ],
    upgrades: [
      { instead: 'I did some work on the API', say: 'I finished integrating the auth endpoint' },
      { instead: 'Same thing today', say: 'Today I will move to unit tests and error states' },
    ],
    sample:
      'Yesterday I wrapped up the retry logic for the webhook handler and got the PR approved. Today I am focusing on adding integration tests for rate-limit responses and deploying to staging. No hard blockers, though I will ping Priya after stand-up to double-check the staging env var.',
    tip: 'Lead with outcomes ("wrapped up", "deployed"), not effort ("I was working on").',
  },
  {
    id: 'rp-slack-blocker',
    title: 'Explaining a Blocker on Slack',
    context: 'Work',
    goal: 'Flag a blocker clearly, show what you already tried, and ask for a specific next step.',
    durationSecs: 60,
    starters: [
      'Quick heads-up — I am blocked on...',
      'I already tried..., which ruled out...',
      'Could you help me confirm... when you have 5 minutes?',
    ],
    upgrades: [
      { instead: 'It is not working, please check', say: 'It returns 403 on staging — could you verify the IAM role?' },
      { instead: 'Please do the needful', say: 'Could you grant read access to that bucket?' },
    ],
    sample:
      'Quick heads-up — I am blocked on testing the CSV export in staging because S3 uploads return a 403 Access Denied. I already checked the bucket name and regenerated local keys, so it looks specific to the staging role. Could you verify whether the export role has PutObject permission when you get a chance?',
    tip: 'Always include: what broke, what you tried, and the exact ask.',
  },
  {
    id: 'rp-deadline',
    title: 'Negotiating a Tight Deadline',
    context: 'Work',
    goal: 'Push back professionally by proposing clear scope trade-offs instead of just saying no.',
    durationSecs: 60,
    starters: [
      'I want to make sure we ship something reliable on Friday...',
      'If we keep the full scope, we will likely need until...',
      'To hit Friday, I can ship... now and follow up with... next sprint.',
    ],
    upgrades: [
      { instead: 'This is impossible in 2 days', say: 'To deliver this safely in two days, we would need to trim scope' },
      { instead: 'I will try my best', say: 'I can commit to the core flow by Friday' },
    ],
    sample:
      'I want to make sure we ship something reliable on Friday. Right now, both the bulk-edit table and CSV export together are about four days of work including QA. To hit Friday cleanly, I suggest shipping the bulk-edit flow first and moving CSV export to Tuesday — or keeping both if we push release to next Wednesday. Which trade-off works better for the team?',
    tip: 'Never just drop a delay — give your manager two concrete options.',
  },
  {
    id: 'rp-ask-help',
    title: 'Asking for Help Clearly',
    context: 'Work',
    goal: 'Ask a senior teammate for help without apologizing excessively or losing focus.',
    durationSecs: 60,
    starters: [
      'Do you have 10 minutes to sanity-check my approach on...?',
      'Here is the behavior I expected versus what actually happens...',
      'My current hunch is... — does that sound right to you?',
    ],
    upgrades: [
      { instead: 'Sorry to disturb you, small doubt', say: 'Do you have a quick minute to sanity-check an approach?' },
      { instead: 'I am totally stuck', say: 'I narrowed it down to two hypotheses and want a second pair of eyes' },
    ],
    sample:
      'Hey Arjun, do you have ten minutes to sanity-check my caching approach for the leaderboard API? I expected Redis invalidation to clear stale ranks on write, but users still see old scores for about 20 seconds. My hunch is a race condition in the read-through fallback — does that sound like a reasonable place to start debugging?',
    tip: 'Replace "doubt" with "question" or "sanity check" for natural global workplace phrasing.',
  },
  {
    id: 'rp-small-talk',
    title: 'Small Talk Before a Meeting',
    context: 'Everyday',
    goal: 'Open a call warmly and naturally in 20–30 seconds before transitioning to the agenda.',
    durationSecs: 45,
    starters: [
      'Good morning! How has your week been going so far?',
      'We are getting some great weather here in... — how is it on your end?',
      'Looks like everyone is here — shall we dive into the agenda?',
    ],
    upgrades: [
      { instead: 'Did you take your lunch?', say: 'How is your afternoon going?' },
      { instead: 'What is your good name?', say: 'Nice to meet you — I am Tarun.' },
    ],
    sample:
      'Hey Sarah, good morning! How has your week been going so far? Things have been busy here wrapping up the sprint, though the cooler weather in Bangalore definitely helps. Looks like everyone is in — shall we dive into the design review?',
    tip: 'Keep small talk light and brief, then offer a smooth bridge phrase ("shall we dive in?").',
  },
  {
    id: 'rp-followup-email',
    title: 'Post-Interview Follow-Up',
    context: 'Interview',
    goal: 'Send a concise, memorable thank-you note that references a specific technical moment.',
    durationSecs: 60,
    starters: [
      'Thank you for taking the time to discuss... today.',
      'I especially enjoyed our conversation about...',
      'If helpful, I would be happy to share more context on...',
    ],
    upgrades: [
      { instead: 'Please revert back with the result', say: 'Looking forward to hearing about the next steps' },
      { instead: 'Hoping for a positive reply', say: 'I would be excited to contribute to the team' },
    ],
    sample:
      'Hi Neha, thank you for taking the time to walk through the payments architecture with me today. I especially enjoyed discussing how your team handles idempotency keys during retry spikes — it aligned closely with the webhook work I built recently. Looking forward to hearing about the next steps, and happy to share any extra details if helpful.',
    tip: 'Mention one concrete technical detail from the call so the note feels genuinely tailored.',
  },
  {
    id: 'rp-code-review',
    title: 'Code Review Disagreement',
    context: 'Work',
    goal: 'Disagree constructively on an implementation detail while staying collaborative.',
    durationSecs: 60,
    starters: [
      'I see why this works nicely for the current case. One concern I have is...',
      'Have we considered... to keep future changes simpler?',
      'I am happy to go with your preference if we think the risk is low — what do you think?',
    ],
    upgrades: [
      { instead: 'This code is wrong', say: 'I spotted an edge case when the array is empty' },
      { instead: 'You should change this', say: 'Would extracting a helper here make this easier to test?' },
    ],
    sample:
      'I see why putting the retry directly inside the controller works for the current flow. One concern I have is that it mixes transport logic with business rules, which makes unit testing harder as we add more webhooks. What do you think about extracting a small retry helper? Happy to keep it simple for now if we want to ship fast and track a follow-up.',
    tip: 'Critique the trade-off, never the person.',
  },
  {
    id: 'rp-bug-to-pm',
    title: 'Explaining a Bug to a PM',
    context: 'Work',
    goal: 'Translate a technical bug into user impact, root cause in plain English, and ETA.',
    durationSecs: 60,
    starters: [
      'Here is the quick summary of what users saw...',
      'In plain terms, the issue happened because...',
      'We have a fix underway and expect it live by...',
    ],
    upgrades: [
      { instead: 'Null pointer exception in line 42', say: 'A missing profile field caused the checkout page to freeze' },
      { instead: 'We are looking into it', say: 'We isolated the cause and expect a hotfix within two hours' },
    ],
    sample:
      'Here is the quick summary: roughly 4% of mobile users saw the checkout button freeze after applying a coupon. In plain terms, an older coupon format returned an empty discount field that the button did not expect. We have already reproduced it locally, the hotfix is in review, and we expect it live in production by 4:30 PM IST with a monitoring alert in place.',
    tip: 'PMs need three facts: who is affected, why (without jargon), and when it is fixed.',
  },
];
