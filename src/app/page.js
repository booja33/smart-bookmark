"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [user, setUser] = useState(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [bookmarks, setBookmarks] = useState([]);

  // Get logged-in user
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_, session) => {
        setUser(session?.user || null);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  // Load bookmarks
  const loadBookmarks = async () => {
    const { data } = await supabase
      .from("bookmarks")
      .select("*")
      .order("created_at", { ascending: false });

    setBookmarks(data || []);
  };

  // ⭐ REALTIME SUBSCRIPTION
  useEffect(() => {
    if (!user) return;

    loadBookmarks();

    const channel = supabase
      .channel("bookmarks-live")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "bookmarks",
        },
        () => {
          loadBookmarks();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  // Login
  const login = async () => {
    await supabase.auth.signInWithOAuth({
      provider: "google",
    });
  };

  // Logout
  const logout = async () => {
    await supabase.auth.signOut();
  };

  // Add bookmark
  const addBookmark = async () => {
    if (!title || !url) return alert("Fill all fields");

    await supabase.from("bookmarks").insert([
      {
        title,
        url,
        user_id: user.id,
      },
    ]);

    setTitle("");
    setUrl("");
  };

  // Delete bookmark
  const deleteBookmark = async (id) => {
    await supabase.from("bookmarks").delete().eq("id", id);
  };

  return (
    <div className="p-10 flex flex-col gap-4">

      {!user ? (
        <button
          onClick={login}
          className="bg-blue-600 text-white px-6 py-3 rounded-lg"
        >
          Sign in with Google
        </button>
      ) : (
        <>
          <h2 className="text-xl font-bold">
            Welcome {user.email}
          </h2>

          {/* Add Bookmark */}
          <div className="flex gap-2">
            <input
              placeholder="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="border p-2"
            />

            <input
              placeholder="URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="border p-2"
            />

            <button
              onClick={addBookmark}
              className="bg-green-600 text-white px-4 rounded"
            >
              Add
            </button>
          </div>

          {/* List */}
          <div className="space-y-2">
            {bookmarks.map((b) => (
              <div
                key={b.id}
                className="flex justify-between border p-2 rounded"
              >
                <a
                  href={b.url}
                  target="_blank"
                  className="text-blue-600"
                >
                  {b.title}
                </a>

                <button
                  onClick={() => deleteBookmark(b.id)}
                  className="text-red-500"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>

          <button
            onClick={logout}
            className="bg-red-500 text-white px-6 py-2 rounded"
          >
            Logout
          </button>
        </>
      )}
    </div>
  );
}
