# 3DSlopBlock
<p align="center">
<img src="images/icon_3dfilter.png" width="256">
</p>

A community-curated list of creators who use, or are suspected of using, generative AI to make 3D models and the images that sell them. It powers the **AI Filter for 3D Models** browser extension, which warns you before you buy from, back or follow a listed creator.

The list is a community resource, not a verdict. Everything on it is a flag raised by people and checked by the maintainers, and anyone can ask for a review.

**If you want to report a creator suspected of AI use to the team, click the extension icon in the toolbar to access the form easily.**

| Browser 	| Extension Store 	|
|---	|---	|
| Firefox 	| [Firefox Browser Add-ons](https://addons.mozilla.org/en-GB/firefox/addon/ai-filter-for-3d-models/) 	|
| Chromium (Chrome/Edge/Brave/Vivaldi/Opera GX etc.)	| [Chrome Web Store](https://chromewebstore.google.com/detail/jkffjijkonipklcckilfcahiggfjcmii) 	|

On first run, select the sites you want to apply the filter to, and click the extension icon to manually update the list.

- The list itself checks for updates every hour. Updates can also be pushed manually.
- The extension checks for new data every 15 minutes or so. List can be refreshed manually. 
- Data and reports can take time to verify, so new reports might not appear instantaneously. 

## Why 3DSlopBlock?

The maintainers of this list are 3D artists and Painters of 3D printable models. Since the advent of 3D generative AI the storefronts for 3D printable objects (like many storefronts) have seen a flood of AI-generated models, which makes it harder for human creators to be found.

Some established studios and creators have also started to use generative AI in their models, wholesale or in part, which has cost them the trust of some of their peers, fans and customers.

We think the platforms have not done enough about this. The filter aims to make AI-generated content easier to recognise, so people can decide for themselves what to buy, back or follow.

## The three levels

| Level | What it means | Screenshots |
| --- | --- | --- |
| **Listed for generative AI use** | There is community-documented evidence that the creator uses generative AI in published products. | <a href="images\example_ai_confirmed.png"><img src="images\example_ai_confirmed.png" width="400"></a> |
| **Suspected generative AI use** | The community has flagged credible indications, but not enough to confirm it. The flag is not applied lightly. | <a href="images\example_ai_suspected.png"><img src="images\example_ai_suspected.png" width="400"></a> |
| **Reported change to generative AI** | The creator used to make human-made work and is reported by the community to have switched to, or started incorporating, generative AI. Older work may be human-made, newer work may not be. | <a href="images\example_ai_switched.png"><img src="images\example_ai_switched.png" width="400"></a> |

Where a creator has accounts on several sites, they are listed together, so the warning follows them from one site to the next.

## How a creator gets listed
The process is as follows.

1. Extension user sends in a report using the [report form](https://docs.google.com/forms/d/e/1FAIpQLSezMpU204OQTm6moTjz-HFWVKAEAqqqbQ9ulNbl4y4CEt8SzQ/viewform) (also accessible via the extension), with links to the creator's pages and what they noticed.
2. A maintainer looks at the evidence. There are many AI tells, and experienced 3D artists are aware of these. Disclosing the specifics here would give people who want to hide AI use the means to do so. Commonly known tells are artifacts, AI watermarks, and stylistic inconsistency.
3. If the reported evidence holds up, the creator is added at the level that fits. If it doesn't, they are not listed.

The evidence people send is kept private. It is not published here. See [MODERATION.md](MODERATION.md) for the full process.

### Creators flagged as `Suspected generative AI use` currently also include:
- Creators who use generative AI to "enhance" renders while the model is human-made. 
- Creators who use generative AI for graphics such as logos and backgrounds.

### Using generative AI for these aspects of product presentation shows a clear willingness to make use of generative AI and in our opinion flags all their output as suspect. 


## Think a listing is wrong?

Mistakes happen. If you are a listed creator, or you think someone has been listed unfairly, use the [same form](https://docs.google.com/forms/d/e/1FAIpQLSezMpU204OQTm6moTjz-HFWVKAEAqqqbQ9ulNbl4y4CEt8SzQ/viewform) and choose **Request review or removal of a listing**. Tell us which creator and why. We try to handle these reviews as soon as possible, however we are a small team and only human.

If a listing is found to be wrong, it is removed.

## The browser extension

On a listed creator's page, the extension shows a banner and a full-page warning that you can dismiss. Everywhere else on the supported sites, posts and listings from listed creators are blurred (or hidden, or just tagged, as you prefer). The warning also lists the accounts associated with the creator, so you can go and block or unfollow them if you want to.

Currently supported sites: MyMiniFactory, Cults3D, Kickstarter, Instagram, Patreon, Facebook and X (Twitter). MyMiniFactory and Cults3D are on by default; the other sites are opt-in from the extension's toolbar button.
More platforms are considered if demand is there.

You can change how the extension behaves, or switch off any site or list, from the extension's toolbar button.

The extension is currently available in Firefox. Chromium support should be arriving soon. 
## Privacy

- The extension collects nothing about you and has no accounts or tracking. The full policy is in [PRIVACY.md](PRIVACY.md).
- If you press the report button or a review/removal link, a Google Form opens in a new tab, with the address of the page you were on filled in. Nothing is sent until you submit the form yourself.
- Your browser downloads the list from this repository, so GitHub sees that request, like any other website visit.
- Your settings are stored only in your own browser.
- If something isn't working, the toolbar button can copy a short report about the page you are on. It goes to your clipboard only, and it contains no page content. Feel free to share any issues here on GitHub. 

## Under the hood

The list is kept in a spreadsheet by the maintainers and published here automatically. 

## Future development
- We are validating the listed creators with a small team. We might need to scale up the report function.
- Additional filter option for creators who use generative AI to "enhance" renders while the model is still human-made. 
- Additional filter option for creators who use generative AI for graphics such as logos and backgrounds.