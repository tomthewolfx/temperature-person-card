# Temperature Person Card

A custom Lovelace card for [Home Assistant](https://www.home-assistant.io/): a hand-drawn girl who **dresses for the outdoor temperature**, next to a mercury thermometer. Optionally she also reacts to **rain** and **wind** – umbrella, rain boots, puddles, snow, flying hair and leaves, and an umbrella that turns inside out in a storm.

Everything is plain SVG drawn in code: no images, no dependencies, no build step.

![Outfits](docs/outfits.png)

![Weather](docs/weather.png)

## Features

- 7 outfits that follow an outdoor temperature sensor (freezing coat, winter jacket, jacket, hoodie, light clothes, summer shorts, bikini and sunglasses).
- Mercury thermometer with a −10 … +30 °C scale (blue below zero, red above).
- **Optional** rain and wind entities. If you don't configure them – or the sensors are `unavailable` / `unknown` – the card works as a plain temperature card.
- Rain intensity in three steps, snow instead of rain at or below 0 °C, rain slanted by the wind.
- Wind in two steps: hair sways, gust lines and leaves appear; with rain and strong wind the umbrella flips.
- Automatic unit conversion (km/h, mph, knots, in/h).
- English and Czech (auto-detected from your Home Assistant language).
- Respects `prefers-reduced-motion` (animations are switched off), works with light and dark themes.

## Installation

### HACS (custom repository)

1. HACS → ⋮ → **Custom repositories**.
2. Add `https://github.com/tomthewolfx/temperature-person-card`, category **Dashboard** (called *Lovelace* in older versions).
3. Install **Temperature Person Card** and reload the browser.

### Manual

1. Copy `temperature-person-card.js` to `/config/www/`.
2. Settings → Dashboards → ⋮ → **Resources** → add `/local/temperature-person-card.js` as a *JavaScript module*.
3. Hard-refresh the browser.

## Configuration

Minimal:

```yaml
type: custom:temperature-person
entity: sensor.outdoor_temperature
```

With rain and wind:

```yaml
type: custom:temperature-person
entity: sensor.outdoor_temperature
rain_entity: sensor.rain_rate        # optional, mm/h
wind_entity: sensor.wind_speed       # optional, m/s (km/h, mph and kn are converted)
```

| Option | Default | Description |
| --- | --- | --- |
| `entity` | **required** | Outdoor temperature sensor (°C). |
| `rain_entity` | – | Rain rate sensor, mm/h (`in/h` is converted). Optional. |
| `wind_entity` | – | Wind speed sensor, m/s (`km/h`, `mph`, `kn` are converted). Optional. |
| `wind_unit` / `rain_unit` | from entity | Override the unit if your sensor has no `unit_of_measurement`. |
| `name` | `Outside` / `Venku` | Used for the accessibility label only. |
| `language` | `auto` | `auto`, `en` or `cs`. |
| `show_temperature` | `true` | Show the big temperature number. |
| `show_weather_text` | `true` | Show the rain / wind values under the description. |
| `max_width` | `220` | Card width in px. |
| `cold` / `chilly` / `cool` / `mild` / `warm` / `hot` | `-10` / `0` / `8` / `15` / `22` / `28` | Temperature limits (°C) between the outfits. |
| `rain_light` / `rain_moderate` / `rain_heavy` | `0.1` / `1` / `4` | Rain limits (mm/h): drizzle, rain (umbrella + boots), heavy rain. |
| `wind_fresh` / `wind_strong` | `5` / `10` | Wind limits (m/s): hair and gusts, strong wind (leaves, flipped umbrella). |

Outfit by temperature (with the default limits):

| Temperature | Outfit |
| --- | --- |
| below −10 °C | winter coat, hat, scarf, mittens |
| −10 … 0 °C | winter jacket, hat, scarf |
| 0 … 8 °C | jacket |
| 8 … 15 °C | hoodie |
| 15 … 22 °C | light clothes |
| 22 … 28 °C | summer clothes |
| 28 °C and more | bikini and sunglasses |

## Try it without Home Assistant

Open [`test.html`](test.html) in a browser (keep it in the same folder as `temperature-person-card.js`). It has sliders for temperature, rain and wind, unit selectors, buttons to simulate unavailable or missing entities, a language switch and a dark background toggle – handy for tuning the limits.

## Notes

- Rain and wind are drawn with plain CSS/SVG animations; the card only redraws when one of the watched entities (or the language) changes.
- If the rain or wind entity does not exist, is `unavailable` or `unknown`, it is silently ignored.
- Strings live in the `I18N` object at the top of the JS file – adding another language is a few lines.

## Made with AI

This card was built by a human together with an AI assistant, [Claude](https://www.anthropic.com/claude) by Anthropic. The AI helped write and refactor the code, add the rain and wind features, the translations and this documentation; the idea, direction, testing and decisions are the author's.

The character is drawn as hand-coded SVG paths, traced from an AI-generated reference illustration (not a real person).

## License

[MIT](LICENSE)
