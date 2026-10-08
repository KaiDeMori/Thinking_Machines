// Read-only: reports the restored state in one line and writes nothing.
(async () => {
  const database = await new Promise((resolve, reject) => {
    // Opened without a version, so the open attaches to the existing database and never upgrades it.
    const request = indexedDB.open("otis_dio_personal_data");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    const store_names = Array.from(database.objectStoreNames);
    const transaction = database.transaction(store_names, "readonly");
    const read_all = (store_name) =>
      new Promise((resolve, reject) => {
        const request = transaction.objectStore(store_name).getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    // Every request is issued before the first await, so the transaction never goes idle mid-read.
    const requests = store_names.map((store_name) => [store_name, read_all(store_name)]);
    const records = {};
    for (const [store_name, request] of requests) records[store_name] = await request;

    const conversations = records.conversations ?? [];
    const notebook = (records.notebooks ?? [])[0];
    const meeting = (records.meetings ?? [])[0];
    const local_storage_keys = Object.keys(localStorage);
    const usage_records = JSON.parse(localStorage.getItem("otis_dio_usage_records") ?? "[]");

    console.log(
      "OTIS_1_RESTORE_PROBE inspect " +
        JSON.stringify({
          record_counts: Object.fromEntries(store_names.map((name) => [name, (records[name] ?? []).length])),
          conversation_titles: conversations.map((conversation) => conversation.title ?? null),
          turn_counts: conversations.map((conversation) => conversation.turns.length),
          intent_ids: Array.from(new Set(conversations.map((conversation) => conversation.intent_id))),
          notebook_page_count: notebook ? Object.keys(notebook.pages).length : null,
          meeting_wrapped: meeting ? meeting.wrapped : null,
          meeting_turn_count: meeting ? meeting.turns.length : null,
          usage_record_count: usage_records.length,
          onboarding_completion_flag: localStorage.getItem("otis_dio_onboarding_completion_flag"),
          language: localStorage.getItem("otis_dio_language"),
          theme: localStorage.getItem("otis_dio_theme"),
          thinking_machines_key_count: local_storage_keys.filter((key) => key.startsWith("thinking_machines.")).length,
          otis_dio_keys: local_storage_keys.filter((key) => key.startsWith("otis_dio_")).sort(),
        }),
    );
  } finally {
    database.close();
  }
})();
