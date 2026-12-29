# Power BI dashboard

Built in Power BI Desktop on a star schema: match, tie and forecast tables linked to clubs, seasons, stages and dates.

| This season | Clubs and countries |
|---|---|
| ![This season](../docs/dashboard-this-season.jpg) | ![Clubs](../docs/dashboard-clubs.jpg) |
| **Home advantage** | **Comebacks** |
| ![Home advantage](../docs/dashboard-home-advantage.jpg) | ![Comebacks](../docs/dashboard-comebacks.jpg) |
| **Can you trust it?** | **Club detail** |
| ![Accuracy](../docs/dashboard-accuracy.jpg) | ![Club detail](../docs/dashboard-club-detail.jpg) |

- `measures.md`: what each formula does. The DAX itself is in `project/final.SemanticModel/definition/tables/_Measures.tmdl`.
- `checks.csv`: 40 answers worked out with SQL and compared with Power BI. All match.
- `project/`: the report as text files. Open `final.pbip`, then set the `DataFolder` parameter to your copy of `data/processed/power_bi`.
