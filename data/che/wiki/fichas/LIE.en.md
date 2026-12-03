<!-- generador: code/run_all.py (FOS-WIKI-PAIS-0112, prototipo wiki_v1); fecha: 2026-12-03T01:10:33+01:00; entradas: fossil_fuels_v2_0_fronteras_actuales_long.parquet sha256=1d445d66e09b6d32252f327212918f585e49e4639f72ab74476c0ab3596ed053; fossil_fuels_v2_0_long.parquet sha256=c965b7ca63cb8da726ef907da4d50ad61c0b8d924a34d28017ab7adff8bdc780; fossil_fuels_v2_0_fuentes_por_celda.parquet sha256=8e6a5d0dedb5ed781f1c95ee453ba824da7cdb4e8a4959c97025494a4c600344; fossil_fuels_v2_0_capas_diccionario.csv sha256=33e14302eeba70be93b358613a16f8aa7827c1ef41bfd44095beee06f229606e; fossil_fuels_v2_0_fuentes_por_celda_diccionario.csv sha256=3dc8cfb5809a7db163b69dfa9a0893c83997eea5e8925077fb38e8b2a322140b -->
# Fossil energy in Liechtenstein: how it is reconstructed

This sheet is generated from the sealed series of historical fossil fuels, in PJ and within today's borders. All figures come from the data; citations come from the sources' cards and, where one is missing, «to be completed» is written.

## Summary

Liechtenstein: 4 series (fuel by flow) between 1990 and 2023; 25.4 % of the values are observed in the source, 25.4 % derived, 0.0 % estimated, 49.3 % zero (published or by rule) and 0.0 % come from partial sums or apportioning. The sources contributing the most PJ are UN Energy Statistics (from 1950).

## Borders

**Gas · Apparent consumption**

- From 1990 to 2023, apparent gas consumption in Liechtenstein is the figure of Liechtenstein, the territory of that stretch.

**Gas · Exports**

- From 1990 to 2022, gas exports in Liechtenstein are the figure of Liechtenstein, the territory of that stretch.

**Gas · Imports**

- From 1990 to 2023, gas imports in Liechtenstein are the figure of Liechtenstein, the territory of that stretch.

**Gas · Production**

- From 1990 to 2022, gas production in Liechtenstein is the figure of Liechtenstein, the territory of that stretch.

## Gas · Production

In Liechtenstein, gas production has no source figures: it is calculated or estimated.

### See in the source

There are no PDF reading examples for this series.

### Coverage

- Zero set by a rule, not printed: 33 years (100.0 % of the years in the series).

### Gap filling

This series has no gap-filled years.

## Gas · Imports

In Liechtenstein, gas imports come from UN Energy Statistics (from 1950) from 1990. All 34 years in the series have a source figure.

### Sources

| Source | From | To | Years | PJ | Licence |
|---|---|---|---|---|---|
| UN Energy Statistics (from 1950) | 1990 | 2023 | 34 | 31.8 | The figures may be published citing the source. |

Source figures are weighted by the PJ they contribute within today's borders: for an identity, the figure of its territory; for a sum of parts, that of each part; for an apportioning, the apportioned total times the share.

### See in the source

There are no PDF reading examples for this series.

### Coverage

- Observed in the source: 34 years (100.0 % of the years in the series).

### Gap filling

This series has no gap-filled years.

## Gas · Exports

In Liechtenstein, gas exports has no source figures: it is calculated or estimated.

### See in the source

There are no PDF reading examples for this series.

### Coverage

- Zero set by a rule, not printed: 33 years (100.0 % of the years in the series).

### Gap filling

This series has no gap-filled years.

## Gas · Apparent consumption

In Liechtenstein, apparent gas consumption has no source figures: it is calculated or estimated.

### See in the source

There are no PDF reading examples for this series.

### Coverage

- Derived from its terms (production + imports − exports − bunkers − stocks): 34 years (100.0 % of the years in the series).

### Gap filling

This series has no gap-filled years.

## Emissions: CHE compared with the Global Carbon Project

This section compares the CO₂ from burning coal, oil and gas in Liechtenstein published by CHE (Comparative Historical Emissions, unsealed candidate version) with the figures of the Global Carbon Project (GCP, edition 2026v11). Before 1950, CHE's CO₂ comes from the energy in this sheet (apparent consumption, in today's borders) multiplied by emission factors; from 1950 on, CHE uses the GCP's national figures, so the comparison there is a check on our energy and on the factors. The method's factors are: coal 94.6 t/TJ times 1, oil 73.3 t/TJ times 0.985 and gas 56.1 t/TJ times 0.98 (the IPCC 2006 default emission factor times the method's definition factor), that is 94.6, 72.2 and 55.0 t/TJ. Cement, flaring and other processes are not compared, because in both series they are the GCP's. Figures are in million tonnes of CO₂ (Mt) and come from code reading the pinned files.

### Before 1950: CHE's energy against the GCP

Before 1950 neither CHE nor the GCP has fuel CO₂ for this country.

### From 1950: a check on CHE's energy

From 1950 on, CHE uses the GCP's national figures, so CHE and the GCP coincide. What is checked is whether the energy in this sheet times the method's factors reproduces the GCP. Only years with both energy for this country and a GCP figure count. The factor implied by the GCP is its CO₂ divided by our energy.

| Period | Fuel | GCP, same as CHE (Mt) | Energy × factors (Mt) | Energy × factors − GCP (Mt) | Difference (%) | Factor implied by the GCP (t/TJ) | Method factor (t/TJ) | Years compared |
|---|---|---|---|---|---|---|---|---|
| 1975-1999 | Gas | 0.408 | 0.400 | −0.008 | −1.9 | 56.1 | 55.0 | 10 |
| 2000-2024 | Gas | 1.38 | 1.35 | −0.025 | −1.8 | 56.0 | 55.0 | 24 |

No difference by period and fuel exceeds 10 % with more than 1.0 Mt.

### Years with CO₂ and without energy

32 years have fuel CO₂ in CHE and no apparent-consumption energy for this country in the database; they add up to 3.43 Mt of CHE CO₂, between 1959 and 2024. By reason:

- The GCP gives CO₂ before the first year with energy for this country in the database: 31 years (1959-1989), 3.31 Mt.
- The GCP reaches the latest years and this country's energy in the database ends earlier: one year (2024), 0.115 Mt.

### Sources of this section

GCP: Andrew, R. M.; Peters, G. P. (2026): The Global Carbon Project's fossil CO2 emissions dataset (2026v11). Zenodo. 10.5281/zenodo.23667912. Licence: CC BY 4.0, with citation of the source. CHE: Comparative Historical Emissions, v1 (unsealed candidate), fossil-fuel CO₂ by country and year. Energy: the sealed historical fossil-fuel series of this sheet.

## Bibliography

- United Nations Statistics Division, Energy Statistics Section (to be completed). UNSD Energy Statistics (Energy Statistics Database). United Nations, Department of Economic and Social Affairs, Statistics Division (UNdata, data.un.org). https://unstats.un.org/unsd/energystats/data/
