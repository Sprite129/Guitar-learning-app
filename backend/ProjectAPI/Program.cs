using Microsoft.EntityFrameworkCore;
using Products.Api.Database;
using Products.Api.Endpoints;
using Products.Api.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddCors(options =>
{
    options.AddPolicy("AngularDevPolicy", policy =>
    {
        policy.WithOrigins("http://localhost:4200")
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddHttpClient<RecommendationService>();
builder.Services.AddScoped<RecommendationService>();

builder.Services.AddOpenApi();

var app = builder.Build();

app.UseCors("AngularDevPolicy");

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "Guitar Learning Swagger UI");
        options.RoutePrefix = "swagger";
    });
}

app.UseHttpsRedirection();

app.MapSongEndpoints();
app.MapHistoryEndpoints();
app.MapTrainingChordEndpoints();
app.MapRecommendationEndpoints();

using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    dbContext.Database.Migrate();
}

app.Run();