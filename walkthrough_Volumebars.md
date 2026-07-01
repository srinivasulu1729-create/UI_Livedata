# Volume & Delivery Indicators Added

The complex volume and delivery logic you requested has been successfully implemented on the Daily and Weekly charts. 

## What changed?
- **Total Volume Histogram**: Added a light blue volume bar pinned to the bottom 20% of the charts.
- **Delivery Volume Histogram**: Added a dark blue delivery volume bar stacked/overlayed directly on top of the total volume bar.
- **Dynamic Milestones (Daily/Weekly)**:
  - If a bar represents the highest volume in the last **90 days**, a **Black** text marker indicating the exact volume in millions (e.g. `4.2M`) is rendered directly above it.
  - If it's the highest in the last **1 Year (365 days)**, a **Green** text marker is used instead.
  - If it's the highest in the last **3 Years (1095 days)**, a **Red** text marker is used instead.

> [!NOTE]
> The backend processes these rolling highs dynamically using calendar days and passes the triggers down to the frontend UI, keeping the chart lightweight and fast.

*(Note: As agreed, Intraday charts will simply ignore this complex logic for now, until we decide on the intraday-specific volume strategy).*
