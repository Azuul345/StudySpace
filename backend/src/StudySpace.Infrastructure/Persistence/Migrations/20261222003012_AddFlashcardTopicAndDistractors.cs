using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace StudySpace.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddFlashcardTopicAndDistractors : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DistractorsJson",
                table: "Flashcards",
                type: "TEXT",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TopicId",
                table: "Flashcards",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Flashcards_TopicId",
                table: "Flashcards",
                column: "TopicId");

            migrationBuilder.AddForeignKey(
                name: "FK_Flashcards_Topics_TopicId",
                table: "Flashcards",
                column: "TopicId",
                principalTable: "Topics",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Flashcards_Topics_TopicId",
                table: "Flashcards");

            migrationBuilder.DropIndex(
                name: "IX_Flashcards_TopicId",
                table: "Flashcards");

            migrationBuilder.DropColumn(
                name: "DistractorsJson",
                table: "Flashcards");

            migrationBuilder.DropColumn(
                name: "TopicId",
                table: "Flashcards");
        }
    }
}
