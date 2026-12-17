## Where it comes from

Before I wrote code, I was a fitness coach. The hard part was never explaining an exercise; it was getting the person to come back the following week. MemStack applies that idea to learning: a little at a time, often, and at the right moment.

## What the product does

MemStack is built on short lessons and spaced repetition. A lesson alternates explanations, examples and questions, then introduces its cards. Reviews come in batches of five cards that are due. After flipping a card there is a single question: "Did you recall the answer?" Yes or no.

Two spaces share one account, with separate content, progress and leaderboards:

- **Development**, to consolidate technical knowledge;
- **Business**, to learn how to work with AI as a team.

Levels, badges, streaks and leaderboards support progress.

## Content volumes

Figures documented in the repository as of 17 October 2026. They describe learning content, not users.

| Space | Content |
| --- | --- |
| Development | 12 topics, 30 tracks, 150 lessons, 450 cards, 36 challenges |
| Business | 40 missions, 120 cards, 11 scenarios (including legacy resources) |

## Architecture

- **Frontend**: React, TypeScript and Vite, published as a static site at [memstack.fr](https://memstack.fr) by GitHub Actions.
- **Backend**: Firebase. Authentication, Firestore for progress and preferences, server functions for everything that must not depend on the browser.
- **Payments**: a Stripe integration exists and has been tested in test mode. It has not been opened commercially.

## Technical choices

- **Rules live on the server.** Daily quotas and challenge marking are enforced server-side, not by the client.
- **A save is only confirmed once the server acknowledges it.** The local cache is there to resume an interrupted save, not to pretend something was stored.
- **Permissions are tested on emulators.** The deployment workflow runs the tests and checks access rules before publishing.

## Accepted limits

- No offline learning: you need a connection and an account.
- Subscriptions are implemented but closed.
