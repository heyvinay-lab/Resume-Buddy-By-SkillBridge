# Visual restoration review

Design reference `24373e6f5e76fb050aa938055ce72ed802dc7ed9`. The comparison baseline is the merged 2.0 interface at `15c76b2c3c7f902d9beeb4e113f34e87a5b6dc9b`. The review uses synthetic resume and account fixtures.

## Before implementation

| Page | Original design | 2.0 before restoration | Restoration |
| --- | --- | --- | --- |
| Home | Frosted header, purple ambient light, compact headline, split workspace access and tailoring preview | Oversized headline, large sample and separate marketing sections | Restore the split and sign-in card, keep the builder and guest entry visible, and make the actual A4 sample and FAQ compact |
| Sign-in and protected entry | Centered sign-in card, brand mark, and minimal back/theme controls | Separate sign-in route adds header and footer around the card | Reuse the original centered frame with the 2.0 destination and authentication behavior |
| Create and import | Creation sent users to tailoring; import used the onboarding panels | New entry cards and import in a larger public frame | Keep all entry modes and adopt the original raised panel and compact header |
| Dashboard and Published | Animated three-column thumbnail cards, compact filters, sticky header and mobile dock | Horizontal action row, duplicate navigation, and text-only cards | Restore visual cards and navigation, with the Published view in the filter and secondary actions inside each card's menu |
| Resume studio | Compact studio toolbar, animated tabs, A4 sheet on dotted desk, dedicated mobile preview | Five editor buttons on top of a second mobile control row | Use one editor navigation group, group design under Edit, and open sharing from the toolbar |
| Job tailoring | Centered raised wizard panel, source context, template chooser | Left-aligned minimal form | Restore the guided panel while retaining the 2.0 source selector and all eight templates |
| Career profile and onboarding | Animated section cards and stepped onboarding with compact headings | Much of the original structure remains, with the display font removed globally | Preserve the original components and apply the restored typography |
| Template gallery | Compact frosted controls over the dotted A4 stage | Same studio framing with the expanded collection | Keep its eight-template gallery and remove duplicate chrome or styling where possible |
| Public resume and account settings | No original equivalent | New flat presentation for publication and account management | Apply the original studio paper treatment to public resumes and original bordered cards to settings |
| About, Help, Contact, Privacy, Terms | No original equivalent | New flat marketing pages | Use the restored branded header, typography, and panel treatment |

The design changes sit on top of 2.0. The API, storage, publication, authorization, and migration files are outside this UI change.

## Desktop comparison at 1440 px

| Page | Original reference | 2.0 before restoration | Restored |
| --- | --- | --- | --- |
| Home | [![Original desktop homepage](visual-review/original-home-1440-light.jpg)](visual-review/original-home-1440-light.jpg) | [![2.0 desktop homepage](visual-review/before-home-1440-light.jpg)](visual-review/before-home-1440-light.jpg) | [![Restored desktop homepage](visual-review/restored-home-1440-light.jpg)](visual-review/restored-home-1440-light.jpg) |
| Dashboard | [![Original desktop dashboard](visual-review/original-dashboard-1440-light.jpg)](visual-review/original-dashboard-1440-light.jpg) | [![2.0 desktop dashboard](visual-review/before-dashboard-1440-light.jpg)](visual-review/before-dashboard-1440-light.jpg) | [![Restored desktop dashboard](visual-review/restored-dashboard-1440-light.jpg)](visual-review/restored-dashboard-1440-light.jpg) |
| Editor | [![Original desktop editor](visual-review/original-editor-1440-light.jpg)](visual-review/original-editor-1440-light.jpg) | [![2.0 desktop editor](visual-review/before-editor-1440-light.jpg)](visual-review/before-editor-1440-light.jpg) | [![Restored desktop editor](visual-review/restored-editor-1440-light.jpg)](visual-review/restored-editor-1440-light.jpg) |

## Mobile comparison at 390 px in dark mode

| Page | 2.0 before restoration | Restored |
| --- | --- | --- |
| Home | [![2.0 dark mobile homepage](visual-review/before-home-390-dark.jpg)](visual-review/before-home-390-dark.jpg) | [![Restored dark mobile homepage](visual-review/restored-home-390-dark.jpg)](visual-review/restored-home-390-dark.jpg) |
| Editor | [![2.0 dark mobile editor](visual-review/before-editor-390-dark.jpg)](visual-review/before-editor-390-dark.jpg) | [![Restored dark mobile editor](visual-review/restored-editor-390-dark.jpg)](visual-review/restored-editor-390-dark.jpg) |

[Tailoring at 768 px](visual-review/restored-tailor-768-light.jpg) · [Public resume at 360 px](visual-review/restored-public-360-dark.jpg)

## Verification

- Chromium rendered 18 routes and states in light and dark at 360, 390, 768, and 1440 px. All 144 checks fit their viewport without horizontal page overflow.
- ESLint, TypeScript, the production build, 23 Vitest tests, and 8 Playwright tests passed. Browser tests covered guest editing and account linking, autosave, template switching, the ATS panel, sharing controls, publication privacy and revocation, and selectable-text PDF export.
- The restored homepage email sign-in also passed a separate mobile smoke test. Authentication and data tests used the Firebase Auth Emulator and a disposable local PostgreSQL/PostgREST stack. Live OAuth and AI provider credentials were outside this local run.
- Automatic Vercel deployment is disabled for the review branch.
