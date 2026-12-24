export function databaseResponse(operation: () => unknown, status = 200) {
  try {
    return Response.json(operation(), {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Queue database operation failed", error);
    return Response.json({ error: "The queue is temporarily unavailable. Please try again." }, {
      status: 500,
    });
  }
}
