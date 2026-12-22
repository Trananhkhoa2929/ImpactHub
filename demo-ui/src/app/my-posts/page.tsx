"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight, FileText } from "lucide-react";
import { formatDateTime } from "@/lib/presentation";
import { api } from "@/rebuild/api";
import { useModel } from "@/rebuild/context";
import { Action, Badge, Button, Card, Empty, Field, Heading, Select } from "@/rebuild/primitives";
import styles from "./posts.module.css";

const labels = { PUBLISHED: "Published", HIDDEN: "Hidden", REMOVED: "Removed" };
type Entry = {
  id: string;
  title: string;
  status: keyof typeof labels;
  createdAt: string;
};

export default function MyPosts() {
  const { account } = useModel();
  return <PostList key={account.id} />;
}

function PostList() {
  const [posts, setPosts] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");

  useEffect(() => {
    let active = true;
    api<Entry[]>("/web/posts/mine")
      .then((items) => {
        if (active) setPosts(items);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const query = search.trim().toLowerCase();
  const rows = posts?.filter(
    (p) => (status === "All" || labels[p.status] === status) && p.title.toLowerCase().includes(query),
  );

  return (
    <div className="rb-desk-content">
      <Heading title="My posts" />
      <div className="rb-stack">
        <div className="rb-between">
          <Action href="/community" tone="link">
            Browse forum
          </Action>
          <Action href="/community/create" tone="blue">
            New post
          </Action>
        </div>
        {failed ? (
          <Card className="rb-stack">
            <p role="alert">We couldn&apos;t load your posts.</p>
            <Button
              onClick={() => {
                setFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </Button>
          </Card>
        ) : !posts ? (
          <p role="status">Loading your posts...</p>
        ) : !posts.length ? (
          <Empty title="No posts yet">
            <p>Share your first story to see it here.</p>
          </Empty>
        ) : (
          <Card className="rb-stack">
            <div className="rb-filter">
              <Field label="Search my posts" value={search} onChange={setSearch} />
              <Select label="Status" value={status} onChange={setStatus} options={["All", ...Object.values(labels)]} />
            </div>
            {rows?.length ? (
              <div className={styles.list}>
                {rows.map((p) => (
                  <article className={styles.row} key={p.id}>
                    <span className={styles.icon}>
                      <FileText size={22} aria-hidden="true" />
                    </span>
                    <div className={styles.copy}>
                      {p.status === "PUBLISHED" ? (
                        <Link className="rb-card-title" href={"/community/" + p.id}>
                          {p.title}
                        </Link>
                      ) : (
                        <strong>{p.title}</strong>
                      )}
                      <small className="rb-muted">
                        <time dateTime={p.createdAt}>{formatDateTime(p.createdAt)}</time>
                        {p.status === "HIDDEN" && " · Hidden from the forum"}
                        {p.status === "REMOVED" && " · Removed by a moderator"}
                      </small>
                    </div>
                    <Badge>{labels[p.status]}</Badge>
                    {p.status === "PUBLISHED" && <ChevronRight size={19} aria-hidden="true" />}
                  </article>
                ))}
              </div>
            ) : (
              <Empty title="No matching posts">
                <Button
                  tone="outline"
                  onClick={() => {
                    setSearch("");
                    setStatus("All");
                  }}
                >
                  Clear filters
                </Button>
              </Empty>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
