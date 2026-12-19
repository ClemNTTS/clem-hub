## Where it comes from

Before I wrote code, I was a fitness coach. The hard part was never explaining an exercise; it was getting the person to come back the following week. MemStack applies that idea to learning: a little at a time, often, and at the right moment.

## What the product does

MemStack is a free app for learning software development, with no sign-up. A short lesson introduces an idea, cards bring it back at the right moment, and challenges let you apply it.

<img src="/images/projects/memstack/home.webp" width="1280" height="800" loading="lazy" alt="The MemStack workshop home screen: today's lesson, the active track and progress with Mémo. The interface is in French." />

*The home screen offers a single action: the next lesson or the cards to review. The app is in French.*

- **Lessons.** Mémo, the workshop's guide, alternates explanations, examples and questions. A draft lets you resume a lesson after closing the tab.
- **Cards.** Before flipping a card, you try to recall the idea. Then there is a single answer: yes or no. Reviews come in batches of at most five due cards, oldest first.
- **Challenges.** You read the files of a small case and judge five statements; four correct answers are enough. No submitted code is ever executed.

Levels, badges and streaks make progress visible, with no daily cap.

<img src="/images/projects/memstack/lesson.webp" width="1280" height="800" loading="lazy" alt="A MemStack lesson about Docker: Mémo reacts to the learner's choice and explains the difference between an image and a container." />

*A lesson: Mémo sets up a situation, the learner chooses, the explanation follows.*

## The review rule

It fits in two sentences. A card seen for the first time, or forgotten, comes back 24 hours later. After a successful recall, the new interval is at least the previous one and takes into account twice the time that actually elapsed, capped at 365 days.

Reviewed on the due day, a card therefore comes back after 1, 2, 4, 8 and then 16 days. The demo above applies this rule.

<img src="/images/projects/memstack/card.webp" width="1280" height="800" loading="lazy" alt="A MemStack review card: the question, the revealed answer and the two choices, No and Yes." />

*A card: recall it from memory, reveal, then answer yes or no.*

## The content

Figures documented in the repository as of 19 December 2026. These are volumes of learning content, not users.

| Themes | Tracks | Lessons | Cards | Challenges |
| --- | --- | --- | --- | --- |
| 12 | 30 | 150 | 450 | 36 |

Each lesson aims at one decision or one explanation in three to five minutes. Durations and difficulty still have to be tested in real use.

## From accounts to the browser

Until December 2026, MemStack required an account and relied on Firebase, with a second space aimed at teams. I moved everything into the browser: no account, no server, no subscription.

- **A static site.** The browser runs React, computes due dates, grades challenges and stores progress. No secret and no identity service is needed.
- **Progress in IndexedDB.** One profile per browser, saved as a whole. Every write checks the revision read inside the transaction: if another tab changed the profile, the write is refused rather than overwriting it.
- **Offline.** Once the resources are downloaded, the workshop reopens without a network.
- **A backup you can carry.** The profile exports to JSON and restores in another browser, with a preview before replacing anything.

Stack: React, TypeScript and Vite, published on [memstack.fr](https://memstack.fr) through GitHub Pages. Tests run on the Node.js built-in runner.

## Known limits

- No sync between devices: progress lives in one browser, and it can be lost if site data is cleared without a backup.
- Backup files are not encrypted.
- Manual restore on the final domain and the full rollback still have to be validated.
