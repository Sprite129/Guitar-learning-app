using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ProjectAPI.Migrations
{
    /// <inheritdoc />
    public partial class FlattenTrainingChord : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "FretboardMap",
                table: "TrainingChords");

            migrationBuilder.DropColumn(
                name: "ChordNotes",
                table: "TrainingChords");

            migrationBuilder.AddColumn<float[]>(
                name: "ChordNotes",
                table: "TrainingChords",
                type: "real[]",
                nullable: false,
                defaultValue: new float[0]);

            migrationBuilder.AddColumn<int[]>(
                name: "FretboardMap",
                table: "TrainingChords",
                type: "integer[]",
                nullable: false,
                defaultValue: new int[0]);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "FretboardMap",
                table: "TrainingChords",
                type: "jsonb",
                nullable: false,
                oldClrType: typeof(List<int>),
                oldType: "integer[]");
        }
    }
}
