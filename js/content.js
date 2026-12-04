// All of Dan's words live here, separate from the OS code.
// Bio, jobs and values are copied from the current danosaur.com.
window.Content = {
  name: 'Dan Berman',

  bio: [
    "Hi! Dan Berman here. I’m an IT leader who’s worked at every rung of the IT ladder, from support to engineering to leadership. I deploy thoughtful, scalable solutions and creative automation, and I love mentoring, collaborating, and learning from others along the way.",
    "Outside of work, I’m a musician, photographer, and unapologetic space nerd. Most importantly, I’m a dad and husband, which means I get daily practice in empathy, patience, and telling stupid dad jokes.",
    "Feel free to take a look around and drop me a line if you want to chat!",
  ],

  links: {
    linkedin: 'https://www.linkedin.com/in/dan-berman-6327687/',
    instagram: 'https://www.instagram.com/cobermicus/',
    github: 'https://github.com/lm2807',
  },

  // start/end are decimal years, used for the timeline bar.
  jobs: [
    {
      id: 'sandboxaq', company: 'SandboxAQ', mono: 'SAQ', color: '#41a6f6', start: 2023.75, end: null,
      roles: [{
        title: 'Head of IT', dates: 'October 2023 – Present',
        bullets: [
          'Served as SandboxAQ’s first IT hire, establishing IT as a formal function and building it from a team of one into a globally distributed, multi-person organization.',
          'Drove secure AI enablement at SandboxAQ by launching Glean company-wide for enterprise search and knowledge discovery, coordinating the Claude Enterprise rollout, and guiding the phased migration of Claude workloads to Cloudflare AI Gateway for better visibility into AI usage and spend.',
          'Designed and implemented the entire IT stack from the ground up, including identity, endpoint management, collaboration, ticketing, access governance, device lifecycle, and automation tooling tailored to a remote-first environment.',
          'Partnered with Information Security and leadership to successfully guide SandboxAQ through ISO 27001, SOC 2, and CMMC audits, translating abstract control requirements into concrete IT processes, tools, and documentation.',
          'Served as a key leader in shaping SandboxAQ’s security and acceptable use policies, translating audit and regulatory requirements into clear, enforceable rules for device management, access, and day-to-day technology use.',
        ],
      }],
    },
    {
      id: 'marqeta', company: 'Marqeta', mono: 'MQ', color: '#38b764', start: 2022.08, end: 2023.75,
      roles: [{
        title: 'Lead IT Systems Engineer', dates: 'February 2022 – October 2023',
        bullets: [
          'Served as a technical leader and mentor for the entire IT department on subjects related to both Client Platform Engineering as well as Identity Access Management (IAM) and SaaS Ops; defining roadmap, performing project management, and leading technical approach and working sessions.',
          'Performed evaluation of current IAM practices and contributed to formal recommendations and architectural design of potential new approaches.',
          'Automated workstation compliance alerting, improving remediation time from monthly to nearly real-time.',
          'Developed workstation configuration automation that cut time-to-productivity for new engineers by more than 3 hours.',
          'Led discovery and implementation of Device Trust for workstation and mobile endpoints.',
          'Developed BYOD MDM program including unprecedented automation to improve user experience.',
          'Created set of formal requirements for the evaluation and onboarding of new SaaS vendors.',
        ],
      }],
    },
    {
      // TODO(dan): the live site lists Feb 2022 – Oct 2023 here (same as Marqeta).
      // March 2021 – February 2022 is inferred from the gap between Pixar and Marqeta.
      id: 'fastly', company: 'Fastly', mono: 'F', color: '#b13e53', start: 2021.17, end: 2022.08,
      roles: [{
        title: 'Senior IT Systems Engineer', dates: 'March 2021 – February 2022',
        bullets: [
          'Served as a technical leader and mentor for the entire IT department with respect to identity and user lifecycle.',
          'Automated ~70% of a nearly entirely manual employee offboarding process using a combination of IPaaS tools including BetterCloud and Okta Workflows.',
          'Developed methods to tie together endpoint and identity in ways that allowed for new automation possibilities, using a combination of Jamf and Okta Workflows.',
          'Used background in CPE to contribute and load-share on endpoint projects, as well as fill in during staffing shortages and vacations.',
          'Partnered with Engineering division to onboard team to their Kubernetes environment, allowing for new platforms for deploying solutions.',
          'Completed high-value Okta integrations such as Simpplr, Pingboard, Atlassian Cloud.',
          'Led implementation of Least Privileged Access (LPA) model by assessing and adjusting administrative permissions for entire IT department for key services.',
          'Partnered with Security team on SOX compliance auditing for SaaS/Identity, as well as additional integrations for security reporting.',
        ],
      }],
    },
    {
      id: 'pixar', company: 'Pixar', mono: 'PX', color: '#ffcd75', start: 2015.17, end: 2021.17,
      roles: [
        {
          title: 'Senior Systems Engineer, Cloud Identity & Applications', dates: 'March 2019 – March 2021',
          bullets: [
            'Primary administrator for most Identity/SaaS apps, including Okta, Google, Slack and more.',
            'Designed and maintained user lifecycle operations using a combination of Okta’s native tooling, cloud functions, IPaaS, and infrastructure-as-code (mostly Python).',
            'Wrote a custom Email transfer tool in Ruby that helped migrate company from on-prem Email server to Gmail. SME on administration of entire Atlassian stack (on-prem Jira, Confluence, Crucible).',
            'Primary administrator for Mac VMWare ESXi cluster.',
            'Partnered with production technology department on development and deployment of graphics and render pipeline tools.',
          ],
        },
        {
          title: 'Systems Engineer, Client Platform Engineering', dates: 'March 2015 – March 2019',
          bullets: [
            'Developed automation around management and deployment of Adobe applications at the forefront of a shift in Adobe’s licensing schemes, which I presented at MacDevOps 2019.',
            'Primary point of contact for support team for all Mac endpoint management needs.',
            'Contributed to the development and QA of the Mac CPE team’s open source tools including ruby-jss.',
            'Created build-out automation for laptops for Girls Who Code annual summer program.',
            'Primary administrator for all packaging / software deployment needs for macOS.',
            'Developed CLI tools to automate and/or simplify common tasks for the support team.',
          ],
        },
      ],
    },
    {
      id: 'laika', company: 'LAIKA', mono: 'L', color: '#ef7d57', start: 2010.42, end: 2015.17,
      roles: [
        {
          title: 'Lead Systems Administrator', dates: 'April 2012 – March 2015',
          bullets: [
            'Served as the lead and sole systems administrator for the commercial division of LAIKA, acting as the primary point of contact for the entire IT and production technology infrastructure.',
            'Maintained and doubled capacity of computing cluster aka render farm.',
            'Helped troubleshoot and maintain CG render pipeline.',
            'Partnered with division leadership to align IT roadmap with business goals.',
          ],
        },
        {
          title: 'Desktop Systems Administrator', dates: 'June 2010 – April 2012',
          bullets: [
            'Primary support administrator for stop motion feature film production.',
            'Served as primary asset administrator, ensuring integrity of asset database and partnered with Finance department to perform annual audits.',
            'Wrote a video conversion tool in Ruby for editorial team.',
          ],
        },
      ],
    },
  ],

  values: [
    {
      id: 'long', icon: 'v_long', title: 'Solve For the Long Term',
      bullets: [
        'Do a little more work now to save yourself a lot more work later.',
        'Solutions to problems should be scalable and supportable (by more than just you).',
        '“Is the juice worth the squeeze?” — be cognizant of the sunk cost fallacy and the tech debt of anything you build.',
      ],
    },
    {
      id: 'vacuum', icon: 'v_team', title: 'Don’t Work in a Vacuum',
      bullets: [
        'Transparency and candor whenever possible.',
        'Be cross-collaborative and multidisciplinary. Work performed together is better than work performed separately.',
        'Document as much as you can as extensively as you can.',
      ],
    },
    {
      id: 'fast', icon: 'v_fast', title: 'Fail Fast',
      bullets: [
        'Embrace change.',
        'Don’t be afraid of failure as long as it leads to learning.',
        'Discover what doesn’t work sooner rather than later.',
      ],
    },
    {
      id: 'di', icon: 'v_heart', title: 'Diversity & Inclusion',
      bullets: [
        'Acknowledge your unconscious bias.',
        'Solicit and amplify unheard voices.',
        'Call out inequities when you recognize them.',
      ],
    },
    {
      id: 'learn', icon: 'v_learn', title: 'Continuous Learning',
      bullets: [
        'Be Curious. Chase rabbits.',
        'Be a mentor. Seek mentorship. Nobody is exempt from learning and opportunities for learning can come from anywhere.',
        'Lean towards solutions that create pathways for those around you to grow.',
      ],
    },
  ],

  // Lightbox photos. Space ones also feed the Telescope (target, RA/Dec, note).
  photos: [
    // assets/photos/<file> is 2048px; md/ is 1280px and thumbs/ 480px.
    ...Array.from({ length: 12 }, (_, i) => ({ cat: 'people', file: `people-${i + 1}.jpg` })),
    ...Array.from({ length: 10 }, (_, i) => ({ cat: 'places', file: `places-${i + 1}.jpg` })),
    ...Array.from({ length: 8 }, (_, i) => ({ cat: 'things', file: `things-${i + 1}.jpg` })),
    // The first space photo is the Telescope's opening target.
    { cat: 'space', file: 'space-5.jpg', target: 'M42 · ORION NEBULA', ra: '05h 35m 17s', dec: '−05° 23′ 28″', note: 'Stellar nursery in Orion’s sword, ~1,344 light-years away' },
    { cat: 'space', file: 'space-2.jpg', target: 'M31 · ANDROMEDA GALAXY', ra: '00h 42m 44s', dec: '+41° 16′ 09″', note: '2.5 million light-years away' },
    { cat: 'space', file: 'space-3.jpg', target: 'LUNA', ra: 'VARIES', dec: 'VARIES', note: '384,400 km away. Still not made of cheese.' },
    { cat: 'space', file: 'space-4.jpg', target: 'SOL · TOTAL ECLIPSE', ra: 'VARIES', dec: 'VARIES', note: 'Totality: corona visible.' },
    { cat: 'space', file: 'space-1.jpg', target: 'M27 · DUMBBELL NEBULA', ra: '19h 59m 36s', dec: '+22° 43′ 16″', note: 'Planetary nebula in Vulpecula, ~1,360 light-years away' },
  ],

  // Tapedeck: Dan's favorite bands. Track IDs are iTunes track IDs; titles,
  // previews and store links are fetched from Apple at runtime.
  bands: [
    { name: 'Death Cab for Cutie', color: 'B', tracks: [966379417, 966379420, 718938270, 967446231, 718938137] },
    { name: 'Future Islands', color: 'r', tracks: [791124024, 791124035, 1195221963, 6766567537, 791124028] },
    { name: 'Beach Fossils', color: 't', tracks: [1370896161, 1370817378, 1208633909, 1208634136, 1669579483] },
    { name: 'Alvvays', color: 'o', tracks: [1651310198, 1651326697, 1651269402, 1651326696, 1651310195] },
    { name: 'Youth Lagoon', color: 'p', tracks: [1185722509, 1185722402, 1185722611, 1185722504, 1658414247] },
    { name: 'Monster Rally', color: 'e', tracks: [1652323022, 1593731188, 1593731737, 1652323017, 1593729747] },
  ],

  // `ask` is the button that gets the punchline (default: “Why?”).
  jokes: [
    { file: 'udp_joke.txt', q: 'Want to hear a UDP joke?', a: 'I’d tell you, but you might not get it.', ask: 'Sure!' },
    { file: 'moon_haircut.txt', q: 'How does the moon cut its hair?', a: 'Eclipse it.', ask: 'How?' },
    { file: 'dino_sleep.txt', q: 'What do you call a sleeping dinosaur?', a: 'A dino-snore.', ask: 'What?' },
    { file: 'cloud.txt', q: 'Why did I stop telling cloud jokes?', a: 'They kept going over people’s heads.' },
    { file: 'astronaut_party.txt', q: 'How do astronauts throw a party?', a: 'They planet.', ask: 'How?' },
    { file: 'musician.txt', q: 'Why did the musician get locked out?', a: 'They couldn’t find the right key.' },
    { file: 'photographer.txt', q: 'Why did the photographer bring a ladder?', a: 'To get a higher resolution.' },
    { file: 'dino_sorry.txt', q: 'What does a dinosaur say after a fender bender?', a: 'I’m so sorry-saurus.', ask: 'What?' },
    { file: 'have_you_tried.txt', q: 'What’s the first thing an IT dad says at bedtime?', a: 'Have you tried turning it off and on again?', ask: 'What?' },
    { file: 'alphabet.txt', q: 'I only know 25 letters of the alphabet.', a: 'I don’t know y.', ask: 'Which one?' },
    { file: 'ssh.txt', q: 'Why are SSH keys so calm?', a: 'They never lose their composure. They just authenticate.' },
    { file: 'black_hole.txt', q: 'I was going to tell a black hole joke…', a: '…but it sucks.', ask: '…but?' },
  ],
};
