// DanOSaur sprites — hand-drawn pixel art as character grids.
// Each char is a palette color; '.' is transparent. Black outlines are added
// automatically around filled shapes, so the grids only describe fills.
window.Sprites = (() => {
  // Sweetie-16 palette + two skin/hair tones.
  const PAL = {
    k: '#1a1c2c', p: '#5d275d', r: '#b13e53', o: '#ef7d57', y: '#ffcd75',
    l: '#a7f070', e: '#38b764', t: '#257179', n: '#29366f', B: '#3b5dc9',
    b: '#41a6f6', c: '#73eff7', w: '#f4f4f4', g: '#94b0c2', G: '#566c86',
    d: '#333c57', s: '#f2b48c', h: '#8a4b38',
  };

  const D = {};


  // The danosaur.com logo (ringed T-rex in cap and shades), for the menu bar.
  // Drawn flat: the ring is its own outline.
  D.logo = [
    '.........kkkkkkkk.........',
    '.......kkkkkkkkkkkk.......',
    '.....kkkkkwwwwwwkkkkk.....',
    '....kkkwwwwwwwwwwwwkkk....',
    '...kkkwkwwwwwwwwwwwwkkk...',
    '..kkkwwkkkkkwwwwkwwwwkkk..',
    '..kkwwwkkkkkkkkkkwwwwwkk..',
    '.kkwwwkkkkkkkkkkwwwwwwwkk.',
    '.kkwwwkkkkkkkwwkkwwwkwwkk.',
    'kkwwwwkkkkwwwkwkkkkkkwwwkk',
    'kkwwwwkkwwkkkkwkkkkkkwwwkk',
    'kkwwwwkwkkkkkkkkkkkkkkwwkk',
    'kkwwwwkkkwkkkkkkkkkkkkwwkk',
    'kkwwwwkkkwkwkwkwkwkwkwwwkk',
    'kkwwwwkkkkwkwkwkwkwkwwwwkk',
    'kkwwwkkkkkkkkkkkkwwwwwwwkk',
    'kkwwkkkkkkkkwwwwwkkwwwwwkk',
    '.kkkkkkkkkkkwwwwkwkwwwwkk.',
    '.kkkkkkkkkkkwwwwkwkwwwwkk.',
    '..kkkkkkkkkkkwwkkwwwwwkk..',
    '..kkkkkkkkkkkkkkwwwwwkkk..',
    '...kkkkkkkkkkkkwwwwwkkk...',
    '....kkkkkkkkkkwwwwwkkk....',
    '.....kkkkkkkkwwwwkkkk.....',
    '.......kkkkkkkkkkkk.......',
    '.........kkkkkkkk.........',
  ];
  // A medium (48px) version of the logo for the boot screen, dialogs and dan.vcf.
  D.logoM = [
    '..................kkkkkkkkkkkk..................',
    '...............kkkkkkkkkkkkkkkkkk...............',
    '.............kkkkkkkkkkkkkkkkkkkkkk.............',
    '...........kkkkkkkkkkkkkkkkkkkkkkkkkk...........',
    '..........kkkkkkkkwwwwwwwwwwwwkkkkkkkk..........',
    '........kkkkkkkkwwwwwwwwwwwwwwwwkkkkkkkk........',
    '.......kkkkkkkwwwwwwwwwwwwwwwwwwwwkkkkkkk.......',
    '......kkkkkkwwwwwwwwwwwwwwwwwwwwwwwwkkkkkk......',
    '.....kkkkkkwwwwwwwwwwwwwwwwwwwwwwwwwwkkkkkk.....',
    '.....kkkkkwwwwwwkkkkkkwwwwwwwwwwwwwwwwkkkkk.....',
    '....kkkkkwwwwkkkkkkkkkkwwwwwwwkwwwwwwwwkkkkk....',
    '...kkkkkwwwwwkkkkkkkkkkkkkkkkkkwwwwwwwwwkkkkk...',
    '...kkkkwwwwwkkkkkkkkkkkkkkkkkkwwwwwwwwwwwkkkk...',
    '..kkkkkwwwwkkkkkkkkkkkkkkkkkkkwwwwwwwwwwwkkkkk..',
    '..kkkkwwwwwkkkkkkkkkkkkkkkkkwwwwwwwwwwwwwwkkkk..',
    '.kkkkkwwwwwkkkkkkkkkkkkkwwwkkkkwwwwwwwwwwwkkkkk.',
    '.kkkkwwwwwwkkkkkkkwwwwwwwwwkkkkkkkkkkkkwwwwkkkk.',
    '.kkkkwwwwwwkkkkkwwwkkkkkkwwkkkkkkkkkkkkwwwwkkkk.',
    'kkkkwwwwwwwkkkkwwkkkkkkkkkwkkkkkkkkkkkkwwwwwkkkk',
    'kkkkwwwwwwwkkkwwkkkkkkkkkkwkkkkkkkkkkkkwwwwwkkkk',
    'kkkkwwwwwwwwkwwkkkkkkkkkkkkkkkkkkkkkkkkkwwwwkkkk',
    'kkkkwwwwwwwwkkkkkkkkkkkkkkkkkkkkkkkkkkkkwwwwkkkk',
    'kkkkwwwwwwwwkkkkkwkkkkkkkkkkkkkkkkkkkkkkwwwwkkkk',
    'kkkkwwwwwwwkkkkkkwkkkwkkkwkkkwkkkwkkkwkkwwwwkkkk',
    'kkkkwwwwwwwkkkkkkkwwwkwkwkwkwkwkwkwkwkwkwwwwkkkk',
    'kkkkwwwwwwwkkkkkkkwkkkwkwkwkwkwkwkwkwkkwwwwwkkkk',
    'kkkkwwwwwwkkkkkkkkkkkkkwkkkwkkkwkkkwkkkwwwwwkkkk',
    'kkkkwwwwwwkkkkkkkkkkkkkkkkkkkkkkkkwwwwwwwwwwkkkk',
    'kkkkwwwwwkkkkkkkkkkkkkkkkkkkkkwwwwwwwwwwwwwwkkkk',
    'kkkkwwwwkkkkkkkkkkkkkkkkkkwwwwwkkkkwwwwwwwwwkkkk',
    '.kkkkwwkkkkkkkkkkkkkkkwwwwwwwwkkkkkkwwwwwwwkkkk.',
    '.kkkkwkkkkkkkkkkkkkkkkwwwwwwwkkkwwwkwwwwwwwkkkk.',
    '.kkkkkkkkkkkkkkkkkkkkkwwwwwwwkkkkkwkwwwwwwkkkkk.',
    '..kkkkkkkkkkkkkkkkkkkkwwwwwwwkkwwkwwwwwwwwkkkk..',
    '..kkkkkkkkkkkkkkkkkkkkwwwwwwwkkwwkwwwwwwwkkkkk..',
    '...kkkkkkkkkkkkkkkkkkkkwwwwwkkkwwwwwwwwwwkkkk...',
    '...kkkkkkkkkkkkkkkkkkkkkwwwkkkwwwwwwwwwwkkkkk...',
    '....kkkkkkkkkkkkkkkkkkkkwwkkkwwwwwwwwwwkkkkk....',
    '.....kkkkkkkkkkkkkkkkkkkkkkkkwwwwwwwwwkkkkk.....',
    '.....kkkkkkkkkkkkkkkkkkkkkkkwwwwwwwwwkkkkkk.....',
    '......kkkkkkkkkkkkkkkkkkkkkwwwwwwwwwkkkkkk......',
    '.......kkkkkkkkkkkkkkkkkkkkwwwwwwwkkkkkkk.......',
    '........kkkkkkkkkkkkkkkkkkwwwwwwkkkkkkkk........',
    '..........kkkkkkkkkkkkkkkwwwwwkkkkkkkk..........',
    '...........kkkkkkkkkkkkkkkkkkkkkkkkkk...........',
    '.............kkkkkkkkkkkkkkkkkkkkkk.............',
    '...............kkkkkkkkkkkkkkkkkk...............',
    '..................kkkkkkkkkkkk..................',
  ];
  const FLAT = new Set(['logo', 'logoM', 'co_sandboxaq']);

  // Social icons (menu bar, About, business card). Drawn flat.
  D.soc_linkedin = [
    '.BBBBBBBBB.',
    'BBBBBBBBBBB',
    'BBwBBBBBBBB',
    'BBBBBBBBBBB',
    'BBwBwBwwBBB',
    'BBwBwwBBwBB',
    'BBwBwBBBwBB',
    'BBwBwBBBwBB',
    'BBwBwBBBwBB',
    'BBBBBBBBBBB',
    '.BBBBBBBBB.',
  ];
  D.soc_instagram = [
    '..rpppppp..',
    '.r.......p.',
    'r.......p.p',
    'o...rrp...p',
    'o..r...p..p',
    'o..r...r..p',
    'o..o...r..p',
    'o...orr...p',
    'o.........r',
    '.o.......r.',
    '..oooooor..',
  ];
  D.soc_github = [
    '...kkkkk...',
    '.kkkkkkkkk.',
    'kkwkkkkkwkk',
    'kkwwwwwwwkk',
    'kwwwwwwwwwk',
    'kwwwwwwwwwk',
    'kwwwwwwwwwk',
    'kkwwwwwwwkk',
    'kkkkwwwkkkk',
    '.wkkwwwkkk.',
    '...kwwwk...',
  ];
  // dan.vcf: a business card with a tiny DanOSaur avatar.
  // The empty border leaves room for the automatic outline, so the white card
  // still reads on white windows.
  D.card = [
    '................',
    '.wwwwwwwwwwwwww.',
    '.wnnnwwwwwwwwww.',
    '.weeewkkkkkkkww.',
    '.wekewwwwwwwwww.',
    '.weeewggggggwww.',
    '.wwwwwwwwwwwwww.',
    '.wBwggggwrwgggw.',
    '.wwwwwwwwwwwwww.',
    '.wkwggggwwwwwww.',
    '.wwwwwwwwwwwwww.',
    '................',
  ];

  // Weather icons (menu bar + Weather app). Outlines are drawn in, so they render flat.
  D.wx_sun = [
    '.....k.....',
    '..k.kyk.k..',
    '.kykkkkkyk.',
    '..kkyyykk..',
    '.kkyyyyykk.',
    'kykyyyyokyk',
    '.kkyyyookk.',
    '..kkyookk..',
    '.kykkkkkyk.',
    '..k.kyk.k..',
    '.....k.....',
  ];
  D.wx_moon = [
    '...........',
    '...kk......',
    '..kyyk.....',
    '.kyyk......',
    '.kyyk......',
    '.kyyyk.....',
    '.kyyyokk...',
    '.kyyooook..',
    '..kooook...',
    '...kkkk....',
    '...........',
  ];
  D.wx_partly = [
    '....k.kk.k.',
    '...kykyykyk',
    '..k.kyyyykk',
    '.kykyyyyoky',
    '..kwwwyookk',
    '.kwwwwookk.',
    'kwwwwwwkkyk',
    'kwwwwwwwkk.',
    'kgggggggk..',
    '.kkkkkkk...',
    '...........',
  ];
  D.wx_partlyn = [
    '.....kyk...',
    '....kyyk...',
    '...kyyyk...',
    '...kyyyk..k',
    '..kkwyyokko',
    '.kwwwwooook',
    'kwwwwwwook.',
    'kwwwwwwwk..',
    'kwwwwwwwk..',
    'kggggggk...',
    '.kkkkkk....',
  ];
  D.wx_cloud = [
    '...........',
    '....kkk....',
    '...kwwwk...',
    '..kkwwwwk..',
    '.kwwwwwwwk.',
    '.kwwwwwwwwk',
    '.kwwwwwwwwk',
    '.kgggggggk.',
    '..kkkkkkk..',
    '...........',
    '...........',
  ];
  D.wx_fog = [
    '...........',
    '...........',
    '.gggggggg..',
    '...........',
    '..GGGGGGGGG',
    '...........',
    'gggggggg...',
    '...........',
    '..GGGGGGGG.',
    '...........',
    '...........',
  ];
  D.wx_rain = [
    '....kkkk...',
    '...kggggk..',
    '..kgggggkk.',
    '.kggggggggk',
    '.kggggggggk',
    '.kGGGGGGGGk',
    '..kkkkkkkk.',
    '...........',
    '...B..B..B.',
    '..B..B..B..',
    '....B..B...',
  ];
  D.wx_drizzle = [
    '....kkkk...',
    '...kggggk..',
    '..kgggggkk.',
    '.kggggggggk',
    '.kggggggggk',
    '.kGGGGGGGGk',
    '..kkkkkkkk.',
    '...........',
    '......b....',
    '...b.....b.',
    '.....b.....',
  ];
  D.wx_snow = [
    '....kkkk...',
    '...kwwwwk..',
    '..kwwwwwkk.',
    '.kwwwwwwwwk',
    '.kwwwwwwwwk',
    '.kggggggggk',
    '..kkkkkkkk.',
    '...........',
    '..b.....b..',
    '.....b.....',
    '...b...b..b',
  ];
  D.wx_storm = [
    '....kkkk...',
    '...kGGGGk..',
    '..kGGGGGkk.',
    '.kGGGGGGGGk',
    '.kGGGGGGGGk',
    '.kddddddddk',
    '..kkkkykkk.',
    '....kyyk...',
    '...kyyk....',
    '...kyk.....',
    '....k......',
  ];

  // Ticket Blaster ship, with the DanOSaur in the cockpit (two engine frames).
  const shipTop = [
    '.....cccc.......',
    '....ceeeec......',
    '....ceekec......',
    '..GGgggggggg....',
    '.GgwwwwwwwwggG..',
  ];
  const shipBottom = [
    '.GgggggggggggG..',
    '..GGgggggggg....',
    '....GG..GG......',
  ];
  D.ship = [...shipTop, 'oGgggggrrggggggw', ...shipBottom];
  D.shipB = [...shipTop, 'yGgggggrrggggggw', ...shipBottom];


  D.about = [
    '................',
    '....nnnnnnnn....',
    '...nnnnwwnnnn...',
    '...nnnnwnnnnn...',
    '..nnnnnnnnnnnn..',
    '...ssssssssss...',
    '...shhhsshhhs...',
    '...shkhhhhkhs...',
    '...shhhsshhhs...',
    '...ssssssssss...',
    '...hssssssssh...',
    '...hhsrrrrshh...',
    '....hhhhhhhh....',
    '.....hhhhhh.....',
    '..BBBBBBBBBBBB..',
    '................',
  ];

  // A sheet of paper with a briefcase in front of it.
  D.resume = [
    '.wwwwwwww.......',
    '.wwwwwwwwg......',
    '.wGGGGGwwgg.....',
    '.wwwwwwwwwww....',
    '.wGGGGGGGGww....',
    '.wwwwwwwwwww....',
    '.wGGGGGGGGww....',
    '.wwwwwwwwwww....',
    '.wGGGGGGkkkkk...',
    '.wwwwwwwkwwwk...',
    '.wGGGkkkkkkkkkkk',
    '.wwwwkoooooooook',
    '.wGGGkkkkyyykkkk',
    '.wwwwkhhhhhhhhhk',
    '.wwwwkhhhhhhhhhk',
    '.....kkkkkkkkkkk',
  ];

  // Résumé emblems, one per company (shown in the job header badge).
  // Pixar: the Luxo ball.
  D.co_pixar = [
    '..............',
    '.....yyyy.....',
    '...yyyyyyyy...',
    '..ywyyyryyyy..',
    '..wyyyrrryyy..',
    '.yyyyrrrrryyy.',
    '.yyyyyrrryyyy.',
    '.yyyyyryryyyy.',
    '.BBByyyyyyyBB.',
    '.yBBBBBBBBBBo.',
    '..yyBBBBBByo..',
    '..yyyyyyyyoo..',
    '...yyyyyooo...',
    '.....oooo.....',
  ];
  // LAIKA: a Coraline-style sewing button.
  D.co_laika = [
    '..............',
    '.....GGGG.....',
    '...GGGGGGGG...',
    '..GGgdddddGG..',
    '..GgdddddddG..',
    '.GGddkkdkkdGG.',
    '.GGddkkdkkdGG.',
    '.GGddddddddGG.',
    '.GGddkkdkkdGG.',
    '..GddkkdkkdG..',
    '..GGddddddGG..',
    '...GGGGGGGG...',
    '.....GGGG.....',
    '..............',
  ];
  // Fastly: a stopwatch (their logo, and the point of a CDN).
  D.co_fastly = [
    '..............',
    '......gg......',
    '......GG......',
    '....gggggg....',
    '...gwwwGwwg...',
    '..gwwwwwwrwg..',
    '..gwwwwwrwwg..',
    '..gwwwkrwwwg..',
    '..gGwwkwwwwG..',
    '..gwwwwwwwwg..',
    '..gwwwwwwwwg..',
    '...gwwwwwwg...',
    '....gggGgg....',
    '..............',
  ];
  // Marqeta: a payment card.
  D.co_marqeta = [
    '..............',
    '..............',
    '..............',
    '.dddddddddddd.',
    '.dddddddddddd.',
    '.ddyyyddddddd.',
    '.ddyoyddddlld.',
    '.dddddddddddd.',
    '.ddggdggdggdd.',
    '.dddddddddddd.',
    '.dddddddddddd.',
    '..............',
    '..............',
    '..............',
  ];
  // SandboxAQ: an atom, for the Q in AQ. Drawn flat, in ink.
  D.co_sandboxaq = [
    '.......k.......',
    '......k.k......',
    '......k.k......',
    '..kk.k...k.kk..',
    '.k..kkk.kkk..k.',
    '.k...kkkkk...k.',
    '..k..kwwwk..k..',
    '...kkkwwwkkk...',
    '..k..kwwwk..k..',
    '.k...kkkkk...k.',
    '.k..kkk.kkk..k.',
    '..kk.k...k.kk..',
    '......k.k......',
    '......k.k......',
    '.......k.......',
  ];

  // Konami code stampede: a running T-rex and triceratops, two frames each.
  D.rex1 = [
    '................',
    '.........eeeee..',
    '........eeeeeee.',
    '........eewkeee.',
    '........eeeeeee.',
    '........eeewwww.',
    '.......eeeelll..',
    'e.....eeeeel....',
    'ee...eeeeeel.e..',
    '.eeeeeeeeelleee.',
    '..eeeeeeeelll...',
    '...eeeeeeell....',
    '.....ee..ee.....',
    '....ee....ee....',
    '...ee......ee...',
    '................',
  ];
  D.rex2 = [
    '................',
    '.........eeeee..',
    '........eeeeeee.',
    '........eewkeee.',
    '........eeeeeee.',
    '........eeewwww.',
    '.......eeeelll..',
    'e.....eeeeel....',
    'ee...eeeeeel.e..',
    '.eeeeeeeeelleee.',
    '..eeeeeeeelll...',
    '...eeeeeeell....',
    '......eeee......',
    '......e..e......',
    '.....ee..ee.....',
    '................',
  ];
  D.trike1 = [
    '..................',
    '.............w....',
    '...........yyw..w.',
    '..........yyytttw.',
    '..........yytkttt.',
    '...ttttt..yyttttwt',
    '.tttttttttyttttt..',
    'ttttttttttytttt...',
    '.ttttttttttttt....',
    '..tttttttttttt....',
    '...gtttttttttg....',
    '...tt.tt..tt.tt...',
    '..tt.tt..tt.tt....',
    '..................',
  ];
  D.trike2 = [
    '..................',
    '.............w....',
    '...........yyw..w.',
    '..........yyytttw.',
    '..........yytkttt.',
    '...ttttt..yyttttwt',
    '.tttttttttyttttt..',
    'ttttttttttytttt...',
    '.ttttttttttttt....',
    '..tttttttttttt....',
    '...gtttttttttg....',
    '....tt.tt.tt.tt...',
    '....tt.tt..tt.tt..',
    '..................',
  ];

  D.camera = [
    '................',
    '................',
    '................',
    '.....GGGG.......',
    '.GGGGGGGGGGGGGG.',
    '.GrrGGGGGGGGGwG.',
    '.ddddkkkkkkdddd.',
    '.dddkbbbbbbkddd.',
    '.dddkbBccBbkddd.',
    '.dddkbBcBBbkddd.',
    '.dddkbbbbbbkddd.',
    '.ddddkkkkkkdddd.',
    '.dddddddddddddd.',
    '................',
  ];

  D.telescope = [
    '................',
    '............ccc.',
    '...........bbbb.',
    '..........bbbb..',
    '.........bwwb...',
    '........bbbb....',
    '.......bbbb.....',
    '......Bbbb......',
    '.....BBBB.......',
    '....BBB.........',
    '.......G........',
    '......GgG.......',
    '.....G.g.G......',
    '....G..g..G.....',
    '...G...g...G....',
    '................',
  ];

  // Values: a shield with a heart on it.
  D.shield = [
    '................',
    '..bbbbbBBBBBB...',
    '..bbbbbBBBBBB...',
    '..bbbbbBBBBBB...',
    '..bbbrrBrrBBB...',
    '..bbrwrrrrrBB...',
    '..bbrrrrrrrBB...',
    '..bbbrrrrrBBB...',
    '..bbbbrrrBBBB...',
    '...bbbbrBBBB....',
    '...bbbbBBBBB....',
    '....bbbBBBB.....',
    '.....bbBBB......',
    '......bBB.......',
    '.......B........',
    '................',
  ];

  D.music = [
    '................',
    '................',
    '................',
    '.rrrrrrrrrrrrrr.',
    '.rwwwwwwwwwwwwr.',
    '.rwGGGwwwwGGGwr.',
    '.rwG.GddddG.Gwr.',
    '.rwGGGwwwwGGGwr.',
    '.rwwwwwwwwwwwwr.',
    '.rrrrrrrrrrrrrr.',
    '.rrrddddddddrrr.',
    '.rrddddddddddrr.',
    '.rrrrrrrrrrrrrr.',
    '................',
  ];

  D.terminal = [
    '................',
    '................',
    '.GGGGGGGGGGGGGG.',
    '.GrGyGeGGGGGGGG.',
    '.kkkkkkkkkkkkkk.',
    '.kkkkkkkkkkkkkk.',
    '.kklkkkkkkkkkkk.',
    '.kkklkkkkkkkkkk.',
    '.kklkkllllkkkkk.',
    '.kkkkkkkkkkkkkk.',
    '.kkkkkkkkkkkkkk.',
    '.kkkkkkkkkkkkkk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ];

  // Activity Monitor (Dan-only analytics): a monitor with a bar chart.
  D.activity = [
    '................',
    '.GGGGGGGGGGGGGG.',
    '.GkkkkkkkkkkkkG.',
    '.GkkkkkllkkkkkG.',
    '.GkkkkkllkkkkkG.',
    '.GkkkkkllkkllkG.',
    '.GkllkkllkkllkG.',
    '.GkllkkllkkllkG.',
    '.GkllkkllkkllkG.',
    '.GGGGGGGGGGGGGG.',
    '......GGGG......',
    '....gggggggg....',
    '................',
  ];

  D.mail = [
    '................',
    '................',
    '................',
    '.wwwwwwwwwwwwww.',
    '.gwwwwwwwwwwwwg.',
    '.wgwwwwwwwwwwgw.',
    '.wwgwwwwwwwwgww.',
    '.wwwgwwwwwwgwww.',
    '.wwwwgwwwwgwwww.',
    '.wwwwwggggwwwww.',
    '.wwwwwwwwwwwwww.',
    '.wwwwwwwwwwwwww.',
    '.wwwwwwwwwwwwww.',
    '................',
  ];

  D.trash = [
    '................',
    '......GGGG......',
    '..GGGGGGGGGGGG..',
    '..gggggggggggg..',
    '...ggGggGggGg...',
    '...ggGggGggGg...',
    '...ggGggGggGg...',
    '...ggGggGggGg...',
    '...ggGggGggGg...',
    '...ggGggGggGg...',
    '...ggGggGggGg...',
    '...ggGggGggGg...',
    '...ggGggGggGg...',
    '....gggggggg....',
    '................',
  ];

  D.hd = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.gggggggggggggg.',
    '.gwwwwwwwwwwwwg.',
    '.gggggggggggggg.',
    '.gggggggggggggg.',
    '.ggggggggggeGgg.',
    '.gggggggggggggg.',
    '.GGGGGGGGGGGGGG.',
    '................',
  ];

  D.readme = [
    '................',
    '...yyyyyyy......',
    '...yyyyyyyo.....',
    '...yyyyyyyoo....',
    '...yyyyyyyooo...',
    '...yyyyyyyyyy...',
    '...yGGGGGGGGy...',
    '...yyyyyyyyyy...',
    '...yGGGGGGyyy...',
    '...yyyyyyyyyy...',
    '...yGGGGGGGGy...',
    '...yyyyyyyyyy...',
    '...yGGGGGyyyy...',
    '...yyyyyyyyyy...',
    '...yyyyyyyyyy...',
    '................',
  ];

  // Values pane icons
  D.v_long = [
    '................',
    '...hhhhhhhhhh...',
    '....cyyyyyyc....',
    '....cyyyyyyc....',
    '.....cyyyyc.....',
    '......cyyc......',
    '.......cc.......',
    '.......cy.......',
    '......cccc......',
    '.....ccyycc.....',
    '....ccyyyycc....',
    '....cyyyyyyc....',
    '...hhhhhhhhhh...',
    '................',
  ];
  D.v_team = [
    '................',
    '................',
    '...ssss..ssss...',
    '...ssss..ssss...',
    '...ssss..ssss...',
    '................',
    '..bbbbbbrrrrrr..',
    '..bbbbbbrrrrrr..',
    '..bbbbbbrrrrrr..',
    '..bbbbbbrrrrrr..',
    '..bbbbbbrrrrrr..',
    '..bbbbbbrrrrrr..',
    '................',
  ];
  D.v_fast = [
    '................',
    '........yyyy....',
    '.......yyyy.....',
    '......yyyy......',
    '.....yyyy.......',
    '....yyyyyyyy....',
    '......yyyy......',
    '.....yyyy.......',
    '....yyyy........',
    '...yyy..........',
    '..yy............',
    '................',
  ];
  D.v_heart = [
    '................',
    '................',
    '...rrr....rrr...',
    '..rrrrr..rrrrr..',
    '..oooooooooooo..',
    '..oooooooooooo..',
    '..yyyyyyyyyyyy..',
    '...yyyyyyyyyy...',
    '...eeeeeeeeee...',
    '....eeeeeeee....',
    '.....bbbbbb.....',
    '......bbbb......',
    '.......pp.......',
    '................',
  ];
  D.v_learn = [
    '................',
    '................',
    '................',
    '..wwwww..wwwww..',
    '.wwwwwwGGwwwwww.',
    '.wggggwGGwggggw.',
    '.wwwwwwGGwwwwww.',
    '.wggggwGGwggggw.',
    '.wwwwwwGGwwwwww.',
    '.wgggwwGGwgggww.',
    '.wwwwwwGGwwwwww.',
    '.BBBBBBBBBBBBBB.',
    '..BBBBBBBBBBBB..',
    '................',
  ];

  // Ticket Blaster targets
  D.printer = [
    '............',
    '...wwwwww...',
    '...wwwwww...',
    '.gggggggggg.',
    '.gggggggggg.',
    '.gGGGGGGGgg.',
    '.ggggggggeg.',
    '.gggggggggg.',
    '.GGGGGGGGGG.',
  ];
  D.fire = [
    '....r.....',
    '...rr.....',
    '...rrr.r..',
    '..rrorrr..',
    '..rroorr..',
    '.rrooyorr.',
    '.rroyyorr.',
    '.rroyyoor.',
    '.rooyyyor.',
    '..rooyoor.',
    '...rrrrr..',
  ];
  D.rack = [
    '.dddddddd.',
    '.dGGGGGGd.',
    '.dGeGrGGd.',
    '.dddddddd.',
    '.dGGGGGGd.',
    '.dGeGeGGd.',
    '.dddddddd.',
    '.dGGGGGGd.',
    '.dGrGeGGd.',
    '.dddddddd.',
    '.dGGGGGGd.',
    '.dGeGeGGd.',
    '.dddddddd.',
  ];

  const cache = new Map();

  function canvas(name, { outline = !FLAT.has(name) && !/^(wx|soc)_/.test(name) } = {}) {
    const key = name + (outline ? '' : ':flat');
    if (cache.has(key)) return cache.get(key);
    const rows = D[name];
    if (!rows) throw new Error('Unknown sprite: ' + name);
    const H = rows.length;
    const W = Math.max(...rows.map((r) => r.length));
    const grid = rows.map((r) => r.padEnd(W, '.').split(''));
    const out = grid.map((r) => r.slice());
    if (outline) {
      const filled = (x, y) => y >= 0 && y < H && x >= 0 && x < W && grid[y][x] !== '.';
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          if (grid[y][x] === '.' && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1)))
            out[y][x] = 'k';
    }
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const ch = out[y][x];
        if (ch === '.') continue;
        ctx.fillStyle = PAL[ch] || '#ff00ff';
        ctx.fillRect(x, y, 1, 1);
      }
    cache.set(key, c);
    return c;
  }

  const urls = new Map();
  function url(name) {
    if (!urls.has(name)) urls.set(name, canvas(name).toDataURL());
    return urls.get(name);
  }

  // <img> scaled by an integer factor so pixels stay square.
  function img(name, scale = 3, alt = '') {
    const c = canvas(name);
    const i = new Image(c.width * scale, c.height * scale);
    i.src = url(name);
    i.alt = alt;
    i.className = 'px';
    i.draggable = false;
    return i;
  }

  return { PAL, defs: D, canvas, url, img };
})();
