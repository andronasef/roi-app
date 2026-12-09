# Store release notes

One folder per version (`app/app.json` `expo.version`), e.g. `1.1.0/ar.txt`.
The release workflows send `ar.txt` as "What's New" to the App Store (ar-SA) and
Google Play (ar). Play allows at most 500 characters. The workflows fail if the
folder for the tagged version is missing.
