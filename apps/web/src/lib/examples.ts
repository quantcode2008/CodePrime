export interface ExampleRequest {
  readonly id: string;
  readonly label: string;
  readonly projectName: string;
  readonly requestText: string;
}

export const EXAMPLE_REQUESTS: readonly ExampleRequest[] = [
  {
    id: "cafe-website",
    label: "Neighborhood cafe website",
    projectName: "Maple Street Cafe",
    requestText:
      "Hi! We're opening a neighborhood cafe next month and need a modern, clean website ASAP. Customers should see our menu, hours, and something like a quick contact form. Keep it simple and affordable please!",
  },
  {
    id: "fitness-portal",
    label: "Boutique fitness studio portal",
    projectName: "Pulse Studio Portal",
    requestText:
      "We want a user-friendly web portal for our fitness studio members to browse class schedules, book a spot, and pay online. Right now we track everything in spreadsheets. It needs to look polished on mobile and launch soon before our summer promo.",
  },
  {
    id: "consulting-redesign",
    label: "B2B consulting site redesign",
    projectName: "Northwind Advisory",
    requestText:
      "Our consulting firm needs a professional website redesign with a few case studies, team bios, and a newsletter signup. We have a modest budget and want something minimal and fast that feels trustworthy for enterprise buyers.",
  },
];
