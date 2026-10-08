(async () => {
  const conversation_id = localStorage.getItem("otis_dio_active_conversation_id");
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open("otis_dio_personal_data");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    const conversation = await new Promise((resolve, reject) => {
      const request = database.transaction("conversations", "readonly").objectStore("conversations").get(conversation_id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const turn = conversation?.turns?.[conversation.turns.length - 1];
    const user_message = turn?.messages?.find((message) => message.role === "user");
    const blocks = Array.isArray(user_message?.content) ? user_message.content : [];
    const documents = blocks.filter((block) => block.type === "document");
    console.log(
      "DOCUMENT_PROBE inspect " +
        JSON.stringify({
          conversation_id,
          turn_id: turn?.turn_id ?? null,
          turn_count: conversation?.turns?.length ?? 0,
          user_prompt: turn?.user_prompt ?? null,
          content_is_array: Array.isArray(user_message?.content),
          document_titles: documents.map((block) => block.title ?? null),
          media_types: documents.map((block) => block.source?.media_type ?? null),
          data_lengths: documents.map((block) => (block.source?.data ?? "").length),
        }),
    );
  } finally {
    database.close();
  }
})();
