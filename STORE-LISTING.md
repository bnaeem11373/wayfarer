# Safarpolis: what to enter in the App Store and Google Play

These answers match the code and the policy of January 2, 2027. If the app starts to store or send anything new, change the code, `privacy.html` and this file together.

## Links

| Field | Value |
| --- | --- |
| Privacy policy | https://bnaeem11373.github.io/wayfarer/privacy.html |
| Terms (Apple: license agreement) | https://bnaeem11373.github.io/wayfarer/terms.html |
| Contact email | safarpolis@gmail.com |
| Support | https://bnaeem11373.github.io/wayfarer/support.html |
| Account deletion (Google) | https://bnaeem11373.github.io/wayfarer/support.html#delete |
| Child safety standards (Google, if asked) | https://bnaeem11373.github.io/wayfarer/terms.html#child-safety |
| Marketing | https://bnaeem11373.github.io/wayfarer/ |

## Listing

- Name: Safarpolis
- Subtitle (Apple, 30): Your travel log and passport
- Short description (Google, 80): Color in your world map, stamp your passport, and compare with friends.
- Keywords (Apple, 100): `travel,map,countries,passport,stamps,visited,trips,journal,flags,geography,friends`
- Category: Travel (Apple) / Travel & Local (Google)
- Price: free, no purchases, no ads

Do not use names of other games or brands in the listing.

Description:

```
See everywhere you have been on one map.

- Mark countries, cities and landmarks
- Collect passport stamps and awards
- Keep dates, notes and photos of each trip
- Plan the places you still want to see
- Compare with friends and play map and flag games
- Your photos and trips are only for the friends you accept
- Try it as a guest. No ads, no purchases, no location tracking
```

## Apple: App Privacy

Tracking: No. Third-party advertising: No. Data types:

- Contact Info: Name, Email Address - linked to the user, App Functionality
- Identifiers: User ID (handle) - linked, App Functionality
- User Content: Photos or Videos, Gameplay Content, Other User Content (trips, notes, profile) - linked, App Functionality
- Sensitive Info: linked, App Functionality. Declared to be safe, because the pretend passport has optional fields for country of origin and citizenship.
- User Content: Customer Support (reports about friends) - not linked, App Functionality
- Location: not collected. The user types in places, the app never reads the position of the phone.

## Google: Data safety

- Does the app collect user data: Yes. Does it share user data: No (only service providers and what the user chooses to show other players or friends)
- Encrypted in transit: Yes
- Users can ask for deletion: Yes, in the app and at the account deletion link above
- Personal info: Name, Email address, User IDs, Other info (country of origin, citizenship; optional) - collected, App functionality and Account management
- Photos and videos: Photos - collected, optional, App functionality
- App activity: Other user-generated content (trips, notes, reports) and Other actions (game scores) - collected, App functionality
- Location: not collected

Ads: No. Government, financial or health app: No. News app: No.

## Permissions

Photos, only the ones the user picks. No location, camera or microphone.

## Age rating

- Target age: 13 and over. Do not tick any group under 13, and do not list it as made for children.
- User-generated content: Yes. Users can communicate: They share names, notes and photos with accepted friends. There is no chat.
- Report, block, and a word filter for names: Yes
- Violence, nudity, drugs, strong language, gambling, contests: No
- Frightening content: None.
- Web browsing, purchases, location sharing: No
- If the result is lower than 13+, set 13+ by hand.

## Notes for the reviewer

Paste this, and give the test login in the review form, never here:

> Without an account: tap "Continue as guest", then mark a country on the map.
> With an account: log in with the test account given in the review form. It needs one accepted friend, so that the friend page, "Report" and "Block" can be tried. Both are at the end of a friend's page.
> Blocked people: the picture at the top, Settings, "Privacy & blocking".
> Delete the account: the picture at the top, Settings, "Your data", "Delete account".
>
> User content: there is a word filter on names, in-app reporting, blocking, and terms with no tolerance for abuse that users accept before they sign up. We look at reports within 24 hours.

## Still needed before sending it in

- Sign in with Apple next to Google, for the iPhone version. Apple asks for it (guideline 4.8) and it needs a developer account.
- An iPhone and Android build of the app. Apple turns down apps that only open a website (guideline 4.2).
- Google Play: 12 testers for 14 days if the developer account is new and personal.
- Somebody who reads new reports every day. They are emailed to the contact address once a day when there are any. Set `handled` in the table `safety_reports` in Supabase when done, and delete the email within 6 months.
