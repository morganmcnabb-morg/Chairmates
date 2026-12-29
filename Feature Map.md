# Chairmates: Feature Map

Updated 2026-12-28. The app answers one question: **where should I ski next?** Details and decisions are in [[Ski App Plan]].

**Key:** green = built (tested in the preview, not on a real mountain), amber = being built, white dashed = idea

```mermaid
flowchart LR
  WELCOME([Welcome]) --> SIGNUP[Sign-up]
  SIGNUP --> CREW[Create or join a group]
  CREW --> HOME[Homepage chairlift]

  HOME --> DAY[Start day and take your seat]
  HOME --> COND[Mountain tab]
  HOME --> GROUP[Your group]
  HOME --> FEED[Group feed]
  HOME --> PROFILE[Profile]

  GROUP --> LINK[One invite link]
  GROUP --> LIVE[Live map of mates]
  GROUP --> CHAT[Group chat]
  GROUP --> MEET[Meeting point]
  MEET -.-> ALERT[Alert in your pocket]
  CHAT --> OFFLINE[Send without signal]
  DAY --> LIVE

  COND --> MAP[Resort map]
  MAP --> WORLD[Maps for every resort]
  COND --> SHARED[Lift data shared by everyone]
  MAP --> VOTES[Run votes, comments, photos]
  VOTES --> NEXT[Run cards: ski this next]

  FEED --> LIKES[Photos, likes, comments]
  PROFILE --> WIPE[Delete my data]

  DAY -.-> RECORD[Record in my pocket]
  RECORD -.-> TRACK[Live track on the map]
  TRACK -.-> LIVE
  DAY --> SUMMARY[Day summary]
  SUMMARY -.-> FEED
  SUMMARY --> BOARD[Vertical leaderboard]
  LIVE -.-> NEARBY[Buzz when a mate is close]
  LINK -.-> CONTACTS[Find contacts]
  LINK -.-> SEARCH[Search usernames]
  PROFILE -.-> LOGIN[Email or phone sign-in]
  VOTES -.-> REPORT[Report and block]

  classDef built fill:#d9ead9,stroke:#4c7a4c,color:#14262e
  classDef doing fill:#fbe6bf,stroke:#b8862b,color:#14262e
  classDef idea fill:#ffffff,stroke:#8a9aa2,color:#14262e,stroke-dasharray:4 4
  class WELCOME,SIGNUP,CREW,HOME,DAY,COND,GROUP,FEED,PROFILE,LINK,LIVE,MAP,VOTES,NEXT,LIKES,WIPE,CHAT,SHARED,MEET,WORLD built
  class OFFLINE doing
  class ALERT,NEARBY,RECORD,TRACK,CONTACTS,SEARCH,LOGIN,REPORT idea
```

## Built
| Feature | What it does |
|---|---|
| Welcome and sign-up | Name, username, photo, birthday (private), home mountain and level |
| Homepage chairlift | You in the first seat, your group beside you, a free seat to invite someone |
| Groups | Create one, share one link, join, rename, leave or remove someone |
| Group chat | Members-only messages inside the group |
| Meeting point | One lift, run, restaurant or spot on the map and a time, shown to the whole group and as a flag. Mates with the app open get an alert. Gone 30 minutes after |
| Piste map look | White slopes, lavender shadows, fir trees, orange lifts, yellow ski routes and names, at every resort |
| 3D view | The mountain from the valley side, like the big board at the lifts. Drag, pinch, twist, tap a run. Draws only when something moves. Not tried on a real phone |
| Day summary | Metres down, runs and time when I press Stop. Lifts, the walk home and long gaps don't count. Tested with pretend GPS |
| Vertical leaderboard | Per group: today, this week, season. Tap someone for their profile |
| Routes | Drawn on the piste map on a profile. Mates only see a route if that person allows it, day by day. Starts at the first lift or run and ends at the last |
| Post my day | Optional, from the summary. Numbers on the Feed, with a link to the route if it's shared |
| Live map of mates | Replaces the chairlift on Home once you start your day. Shows roughly where everyone is, if they choose to share and are at the mountain. Tested with pretend GPS |
| Who's riding | Mates who have started their day move on the chairlift and top the list. The rest are faded |
| Conditions | Open lifts and runs, snow, avalanche risk for European resorts that report it. Weather everywhere |
| Shared lift data | Each resort is read once an hour for everyone, so more users don't mean more requests |
| Resort maps | 4,145 maps in 70 countries. Open or closed status is Europe only |
| Run votes, comments, photos | Thumbs up or down, no counts. Votes last 8 hours, the rest 48 |
| Run cards | Swipe open runs, each drawn in its colour or with a skier's photo, with big thumbs. Best voted for your level comes first |
| Group feed | Posts with photos, likes and comments |
| Profile and Delete my data | Edit your details, or wipe everything |
| Start day | Tap your faded seat or Start day to take your seat. Records while the app is open on screen |

## Being built
| Feature | What it does |
|---|---|
| Send without signal | Messages wait on the phone and go once it's back online. Works in tests; opening the app with no signal still needs a real phone |

## Ideas, and what each one needs
| Feature | Needs |
|---|---|
| Record with the phone in a pocket | iPhone app and testing on real snow. The prototype only records while it's open on screen |
| Live track on the map | Recording. Me as a moving dot, my route behind me, mates around me |
| Buzz when a mate is close | iPhone app |
| Meeting point alert with the phone in a pocket | iPhone app |
| Find contacts | iPhone app and verified phone numbers |
| Search usernames | Nothing: can be built now |
| Email or phone sign-in | Needed before inviting real friends |
| Report and block | Needed before going online |

## Ruled out for now
- Payments
- QR codes for joining a group
