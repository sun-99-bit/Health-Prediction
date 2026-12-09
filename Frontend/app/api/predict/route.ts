export function POST() {
  return Response.json(
    { error: "The legacy prediction form is retired. Use Lifestyle Analysis or Kidney Analysis." },
    { status: 410 },
  )
}
